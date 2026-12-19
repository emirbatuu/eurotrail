import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Pool } from 'pg';
import type {
  BudgetTier,
  DatabaseSchema,
  Profile,
  Route,
  RouteCheckIn,
  RouteCheckInWithUser,
  RouteStop,
  RouteWithDetails,
  SavedTrip,
  SavedTripWithDetails,
} from '@/lib/types/database';
import {
  calculateBudgetTier,
  calculateTotalBudget,
} from '@/lib/utils/budgetHelpers';
import { resolveSessionSecret } from '@/lib/auth/config';
import { createSeedData } from '@/lib/db/seedData';

const IS_VERCEL = process.env.VERCEL === '1';
const LOCAL_DATA_DIR = IS_VERCEL
  ? path.join('/tmp', 'eurotrail-data')
  : path.join(process.cwd(), 'data');
const DB_FILE_PATH = path.join(LOCAL_DATA_DIR, 'db.json');

// ---------------------------------------------------------------------------
// PostgreSQL Singleton (active whenever DATABASE_URL is configured)
// ---------------------------------------------------------------------------

interface PgGlobal {
  __eurotrailPgPool?: Pool;
  __eurotrailPgInitialized?: Promise<void>;
  __eurotrailMemoryOtps?: Map<
    string,
    { codeHash: string; expiresAt: number; attempts: number }
  >;
}

const g = globalThis as typeof globalThis & PgGlobal;

function getDatabaseUrl(): string | null {
  const url =
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    '';
  return url.length > 0 ? url : null;
}

function getPgPool(): Pool | null {
  const url = getDatabaseUrl();
  if (!url) return null;

  if (!g.__eurotrailPgPool) {
    const isLocalhost =
      url.includes('localhost') || url.includes('127.0.0.1');
    g.__eurotrailPgPool = new Pool({
      connectionString: url,
      max: 5,
      ssl: isLocalhost ? undefined : { rejectUnauthorized: false },
    });
  }
  return g.__eurotrailPgPool;
}

async function ensurePgTables(pool: Pool): Promise<void> {
  if (!g.__eurotrailPgInitialized) {
    g.__eurotrailPgInitialized = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS eurotrail_state (
          id TEXT PRIMARY KEY,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS eurotrail_otps (
          email TEXT PRIMARY KEY,
          code_hash TEXT NOT NULL,
          expires_at TIMESTAMPTZ NOT NULL,
          attempts INT NOT NULL DEFAULT 0
        );
      `);
    })().catch((err) => {
      g.__eurotrailPgInitialized = undefined;
      throw err;
    });
  }
  await g.__eurotrailPgInitialized;
}

function normalizeSchema(parsed: Partial<DatabaseSchema>): DatabaseSchema {
  if (
    !Array.isArray(parsed.profiles) ||
    !Array.isArray(parsed.routes) ||
    !Array.isArray(parsed.stops) ||
    !Array.isArray(parsed.saved_trips)
  ) {
    throw new Error('Malformed database structure');
  }
  return {
    profiles: parsed.profiles,
    routes: parsed.routes,
    stops: parsed.stops,
    saved_trips: parsed.saved_trips,
    check_ins: Array.isArray(parsed.check_ins)
      ? parsed.check_ins
      : createSeedData().check_ins ?? [],
  };
}

// ---------------------------------------------------------------------------
// File-Backed Storage Helpers (Local Dev / Serverless /tmp Fallback)
// ---------------------------------------------------------------------------

let mutationQueue: Promise<void> = Promise.resolve();

function withFileLock<T>(operation: () => Promise<T>): Promise<T> {
  const next = mutationQueue.then(operation, operation);
  mutationQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function atomicWriteJson(data: DatabaseSchema): Promise<void> {
  await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
  const tempPath = path.join(
    LOCAL_DATA_DIR,
    `db.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`,
  );
  const serialized = JSON.stringify(data, null, 2);
  await fs.writeFile(tempPath, serialized, 'utf8');
  await fs.rename(tempPath, DB_FILE_PATH);
}

async function readFileDb(): Promise<DatabaseSchema> {
  await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
  try {
    await fs.access(DB_FILE_PATH);
  } catch {
    const seed = createSeedData();
    await atomicWriteJson(seed);
    return seed;
  }

  try {
    const raw = await fs.readFile(DB_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return normalizeSchema(parsed);
  } catch {
    const seed = createSeedData();
    await atomicWriteJson(seed);
    return seed;
  }
}

// ---------------------------------------------------------------------------
// Unified Read / Transactional Mutate Layer (Postgres OR Local File)
// ---------------------------------------------------------------------------

export async function readDb(): Promise<DatabaseSchema> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    const res = await pool.query<{ payload: Partial<DatabaseSchema> }>(
      `SELECT payload FROM eurotrail_state WHERE id = 'main'`,
    );
    if (res.rows.length > 0 && res.rows[0].payload) {
      try {
        return normalizeSchema(res.rows[0].payload);
      } catch {
        // Re-seed below if payload is malformed
      }
    }
    const seed = createSeedData();
    await pool.query(
      `INSERT INTO eurotrail_state (id, payload, updated_at)
       VALUES ('main', $1::jsonb, NOW())
       ON CONFLICT (id) DO NOTHING`,
      [JSON.stringify(seed)],
    );
    return seed;
  }

  return readFileDb();
}

async function mutateDb<T>(
  mutator: (db: DatabaseSchema) => T | Promise<T>,
): Promise<T> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      let res = await client.query<{ payload: Partial<DatabaseSchema> }>(
        `SELECT payload FROM eurotrail_state WHERE id = 'main' FOR UPDATE`,
      );
      if (res.rows.length === 0) {
        const seed = createSeedData();
        await client.query(
          `INSERT INTO eurotrail_state (id, payload, updated_at)
           VALUES ('main', $1::jsonb, NOW())
           ON CONFLICT (id) DO NOTHING`,
          [JSON.stringify(seed)],
        );
        res = await client.query<{ payload: Partial<DatabaseSchema> }>(
          `SELECT payload FROM eurotrail_state WHERE id = 'main' FOR UPDATE`,
        );
      }

      const current = res.rows[0]?.payload
        ? normalizeSchema(res.rows[0].payload)
        : createSeedData();

      const result = await mutator(current);

      await client.query(
        `UPDATE eurotrail_state
         SET payload = $1::jsonb, updated_at = NOW()
         WHERE id = 'main'`,
        [JSON.stringify(current)],
      );
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  return withFileLock(async () => {
    const db = await readFileDb();
    const result = await mutator(db);
    await atomicWriteJson(db);
    return result;
  });
}

export async function writeDb(data: DatabaseSchema): Promise<void> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    await pool.query(
      `INSERT INTO eurotrail_state (id, payload, updated_at)
       VALUES ('main', $1::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [JSON.stringify(data)],
    );
    return;
  }

  return withFileLock(async () => {
    await atomicWriteJson(data);
  });
}

export async function resetDb(): Promise<DatabaseSchema> {
  const seed = createSeedData();
  await writeDb(seed);
  return seed;
}

// ---------------------------------------------------------------------------
// Persistent OTP Storage (Postgres in production, globalThis locally)
// ---------------------------------------------------------------------------

function hashOtp(email: string, code: string): string {
  const secret = resolveSessionSecret(process.env, 'eurotrail-local-otp-salt');
  return crypto
    .createHmac('sha256', secret)
    .update(`${email.toLowerCase()}:${code}`)
    .digest('hex');
}

export async function checkStorageHealth(): Promise<{
  storage: 'postgres' | 'json_local';
  dbConnected: boolean;
}> {
  const pool = getPgPool();
  if (!pool) {
    return { storage: 'json_local', dbConnected: true };
  }
  try {
    await pool.query('SELECT 1');
    return { storage: 'postgres', dbConnected: true };
  } catch {
    return { storage: 'postgres', dbConnected: false };
  }
}

function getMemoryOtpMap() {
  if (!g.__eurotrailMemoryOtps) {
    g.__eurotrailMemoryOtps = new Map();
  }
  return g.__eurotrailMemoryOtps;
}

export async function storeOtpCode(
  email: string,
  code: string,
  ttlSeconds = 600,
): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const codeHash = hashOtp(normalized, code);
  const expiresAt = Date.now() + ttlSeconds * 1000;

  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    await pool.query(
      `INSERT INTO eurotrail_otps (email, code_hash, expires_at, attempts)
       VALUES ($1, $2, to_timestamp($3 / 1000.0), 0)
       ON CONFLICT (email) DO UPDATE
       SET code_hash = EXCLUDED.code_hash,
           expires_at = EXCLUDED.expires_at,
           attempts = 0`,
      [normalized, codeHash, expiresAt],
    );
    return;
  }

  getMemoryOtpMap().set(normalized, { codeHash, expiresAt, attempts: 0 });
}

export async function consumeOtpCode(
  email: string,
  code: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const normalized = email.trim().toLowerCase();
  const cleaned = code.trim();
  const candidateHash = hashOtp(normalized, cleaned);

  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    const res = await pool.query<{
      code_hash: string;
      expires_at: Date;
      attempts: number;
    }>(
      `SELECT code_hash, expires_at, attempts FROM eurotrail_otps WHERE email = $1`,
      [normalized],
    );

    const row = res.rows[0];
    if (!row) {
      return {
        ok: false,
        error: 'No active verification code found. Please request a new code.',
      };
    }
    if (new Date(row.expires_at).getTime() < Date.now()) {
      await pool.query(`DELETE FROM eurotrail_otps WHERE email = $1`, [
        normalized,
      ]);
      return {
        ok: false,
        error: 'Verification code expired. Please request a fresh code.',
      };
    }
    if (row.attempts >= 5) {
      await pool.query(`DELETE FROM eurotrail_otps WHERE email = $1`, [
        normalized,
      ]);
      return {
        ok: false,
        error: 'Too many failed attempts. Please request a new code.',
      };
    }

    const match = crypto.timingSafeEqual(
      Buffer.from(row.code_hash, 'hex'),
      Buffer.from(candidateHash, 'hex'),
    );
    if (!match) {
      await pool.query(
        `UPDATE eurotrail_otps SET attempts = attempts + 1 WHERE email = $1`,
        [normalized],
      );
      return { ok: false, error: 'Incorrect 6-digit code. Please try again.' };
    }

    await pool.query(`DELETE FROM eurotrail_otps WHERE email = $1`, [
      normalized,
    ]);
    return { ok: true };
  }

  const map = getMemoryOtpMap();
  const record = map.get(normalized);
  if (!record) {
    return {
      ok: false,
      error: 'No active verification code found. Please request a new code.',
    };
  }
  if (record.expiresAt < Date.now()) {
    map.delete(normalized);
    return {
      ok: false,
      error: 'Verification code expired. Please request a fresh code.',
    };
  }
  if (record.attempts >= 5) {
    map.delete(normalized);
    return {
      ok: false,
      error: 'Too many failed attempts. Please request a new code.',
    };
  }

  const match = crypto.timingSafeEqual(
    Buffer.from(record.codeHash, 'hex'),
    Buffer.from(candidateHash, 'hex'),
  );
  if (!match) {
    record.attempts += 1;
    return { ok: false, error: 'Incorrect 6-digit code. Please try again.' };
  }

  map.delete(normalized);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Internal Hydration & Financial Helpers
// ---------------------------------------------------------------------------

function sortStops(stops: RouteStop[]): RouteStop[] {
  return [...stops].sort((a, b) => {
    if (a.day_number !== b.day_number) {
      return a.day_number - b.day_number;
    }
    return a.order_index - b.order_index;
  });
}

function hydrateRoute(
  db: DatabaseSchema,
  route: Route,
): RouteWithDetails | null {
  const creator = db.profiles.find((p) => p.id === route.creator_id);
  if (!creator) {
    return null;
  }
  const stops = sortStops(db.stops.filter((s) => s.route_id === route.id));
  const total_budget_eur = calculateTotalBudget(stops);
  const tier = calculateBudgetTier(total_budget_eur);

  return {
    ...route,
    total_budget_eur,
    tier,
    creator,
    stops,
  };
}

function recomputeRouteFinancials(route: Route, routeStops: RouteStop[]): Route {
  const total_budget_eur = calculateTotalBudget(routeStops);
  const tier = calculateBudgetTier(total_budget_eur);
  return {
    ...route,
    total_budget_eur,
    tier,
  };
}

// ---------------------------------------------------------------------------
// Profile Queries & Mutations
// ---------------------------------------------------------------------------

export async function getProfiles(): Promise<Profile[]> {
  const db = await readDb();
  return db.profiles;
}

export async function getProfileById(id: string): Promise<Profile | null> {
  const db = await readDb();
  return db.profiles.find((p) => p.id === id) ?? null;
}

export async function getProfileByEmail(
  eduEmail: string,
): Promise<Profile | null> {
  const normalized = eduEmail.trim().toLowerCase();
  const db = await readDb();
  return (
    db.profiles.find((p) => p.edu_email.trim().toLowerCase() === normalized) ??
    null
  );
}

export interface UpsertProfileInput {
  id?: string;
  edu_email: string;
  full_name: string;
  home_university: string;
  host_city: string;
  host_country: string;
  instagram_handle?: string | null;
  is_verified_student?: boolean;
}

export async function upsertProfile(
  input: UpsertProfileInput,
): Promise<Profile> {
  return mutateDb((db) => {
    const normalizedEmail = input.edu_email.trim().toLowerCase();

    const existingIndex = db.profiles.findIndex(
      (p) =>
        (input.id && p.id === input.id) ||
        p.edu_email.trim().toLowerCase() === normalizedEmail,
    );

    if (existingIndex !== -1) {
      const existing = db.profiles[existingIndex];
      const updated: Profile = {
        ...existing,
        edu_email: normalizedEmail,
        full_name: input.full_name.trim(),
        home_university: input.home_university.trim(),
        host_city: input.host_city.trim(),
        host_country: input.host_country.trim(),
        instagram_handle:
          input.instagram_handle !== undefined
            ? input.instagram_handle?.trim() || null
            : existing.instagram_handle,
        is_verified_student:
          input.is_verified_student ?? existing.is_verified_student,
      };
      db.profiles[existingIndex] = updated;
      return updated;
    }

    const created: Profile = {
      id: input.id ?? `profile-${crypto.randomUUID()}`,
      edu_email: normalizedEmail,
      full_name: input.full_name.trim(),
      home_university: input.home_university.trim(),
      host_city: input.host_city.trim(),
      host_country: input.host_country.trim(),
      instagram_handle: input.instagram_handle?.trim() || null,
      is_verified_student: input.is_verified_student ?? true,
      created_at: new Date().toISOString(),
    };

    db.profiles.push(created);
    return created;
  });
}

// ---------------------------------------------------------------------------
// Route Queries & Mutations
// ---------------------------------------------------------------------------

export interface RouteFilterOptions {
  tier?: BudgetTier;
  country?: string;
  search?: string;
  creatorId?: string;
  includeUnpublished?: boolean;
}

export async function getRoutes(
  filters: RouteFilterOptions = {},
): Promise<RouteWithDetails[]> {
  const db = await readDb();

  let results = db.routes
    .map((route) => hydrateRoute(db, route))
    .filter((item): item is RouteWithDetails => item !== null);

  if (!filters.includeUnpublished) {
    results = results.filter((r) => r.is_published);
  }

  if (filters.tier) {
    results = results.filter((r) => r.tier === filters.tier);
  }

  if (filters.creatorId) {
    results = results.filter((r) => r.creator_id === filters.creatorId);
  }

  if (filters.country) {
    const targetCountry = filters.country.trim().toLowerCase();
    results = results.filter((r) =>
      r.countries.some((c) => c.toLowerCase() === targetCountry),
    );
  }

  if (filters.search) {
    const q = filters.search.trim().toLowerCase();
    results = results.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.origin_city.toLowerCase().includes(q) ||
        r.countries.some((c) => c.toLowerCase().includes(q)) ||
        r.stops.some(
          (s) =>
            s.place_name.toLowerCase().includes(q) ||
            s.city.toLowerCase().includes(q),
        ),
    );
  }

  return results.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export async function getRouteById(
  id: string,
): Promise<RouteWithDetails | null> {
  const db = await readDb();
  const route = db.routes.find((r) => r.id === id);
  if (!route) {
    return null;
  }
  return hydrateRoute(db, route);
}

export type NewRouteStopInput = Omit<RouteStop, 'id' | 'route_id'> & {
  id?: string;
};

export interface CreateRouteInput {
  id?: string;
  creator_id: string;
  forked_from_id?: string | null;
  title: string;
  description: string;
  origin_city: string;
  countries: string[];
  duration_days: number;
  is_published?: boolean;
  stops: NewRouteStopInput[];
}

export async function createRoute(
  input: CreateRouteInput,
): Promise<RouteWithDetails> {
  return mutateDb((db) => {
    const creator = db.profiles.find((p) => p.id === input.creator_id);
    if (!creator) {
      throw new Error(`Creator profile "${input.creator_id}" not found`);
    }

    const routeId = input.id ?? `route-${crypto.randomUUID()}`;
    const createdStops: RouteStop[] = input.stops.map((stop, idx) => ({
      id: stop.id ?? `stop-${crypto.randomUUID()}`,
      route_id: routeId,
      day_number: stop.day_number,
      order_index: stop.order_index ?? idx + 1,
      place_name: stop.place_name,
      city: stop.city,
      category: stop.category,
      lat: stop.lat,
      lng: stop.lng,
      cost_eur: Number.isFinite(stop.cost_eur) ? Math.max(0, stop.cost_eur) : 0,
      student_hack: stop.student_hack ?? null,
      affiliate_url: stop.affiliate_url ?? null,
      notes: stop.notes ?? null,
    }));

    const baseRoute: Route = {
      id: routeId,
      creator_id: input.creator_id,
      forked_from_id: input.forked_from_id ?? null,
      title: input.title.trim(),
      description: input.description.trim(),
      origin_city: input.origin_city.trim(),
      countries: input.countries.map((c) => c.trim()).filter(Boolean),
      duration_days: Math.max(1, Math.round(input.duration_days)),
      total_budget_eur: 0,
      tier: 'under_100',
      forks_count: 0,
      is_published: input.is_published ?? true,
      created_at: new Date().toISOString(),
    };

    const route = recomputeRouteFinancials(baseRoute, createdStops);

    if (route.forked_from_id) {
      const parentRoute = db.routes.find((r) => r.id === route.forked_from_id);
      if (parentRoute) {
        parentRoute.forks_count += 1;
      }
    }

    db.routes.push(route);
    db.stops.push(...createdStops);

    return {
      ...route,
      creator,
      stops: sortStops(createdStops),
    };
  });
}

export interface UpdateRouteInput {
  title?: string;
  description?: string;
  origin_city?: string;
  countries?: string[];
  duration_days?: number;
  is_published?: boolean;
  stops?: NewRouteStopInput[];
}

export async function updateRoute(
  id: string,
  patch: UpdateRouteInput,
): Promise<RouteWithDetails | null> {
  return mutateDb((db) => {
    const routeIndex = db.routes.findIndex((r) => r.id === id);
    if (routeIndex === -1) {
      return null;
    }

    const existing = db.routes[routeIndex];
    let routeStops: RouteStop[];

    if (patch.stops !== undefined) {
      db.stops = db.stops.filter((s) => s.route_id !== id);
      routeStops = patch.stops.map((stop, idx) => ({
        id: stop.id ?? `stop-${crypto.randomUUID()}`,
        route_id: id,
        day_number: stop.day_number,
        order_index: stop.order_index ?? idx + 1,
        place_name: stop.place_name,
        city: stop.city,
        category: stop.category,
        lat: stop.lat,
        lng: stop.lng,
        cost_eur: Number.isFinite(stop.cost_eur)
          ? Math.max(0, stop.cost_eur)
          : 0,
        student_hack: stop.student_hack ?? null,
        affiliate_url: stop.affiliate_url ?? null,
        notes: stop.notes ?? null,
      }));
      db.stops.push(...routeStops);
    } else {
      routeStops = db.stops.filter((s) => s.route_id === id);
    }

    const merged: Route = {
      ...existing,
      title: patch.title !== undefined ? patch.title.trim() : existing.title,
      description:
        patch.description !== undefined
          ? patch.description.trim()
          : existing.description,
      origin_city:
        patch.origin_city !== undefined
          ? patch.origin_city.trim()
          : existing.origin_city,
      countries:
        patch.countries !== undefined
          ? patch.countries.map((c) => c.trim()).filter(Boolean)
          : existing.countries,
      duration_days:
        patch.duration_days !== undefined
          ? Math.max(1, Math.round(patch.duration_days))
          : existing.duration_days,
      is_published:
        patch.is_published !== undefined
          ? patch.is_published
          : existing.is_published,
    };

    const recalculated = recomputeRouteFinancials(merged, routeStops);
    db.routes[routeIndex] = recalculated;

    return hydrateRoute(db, recalculated);
  });
}

export async function deleteRoute(id: string): Promise<boolean> {
  return mutateDb((db) => {
    const initialCount = db.routes.length;
    db.routes = db.routes.filter((r) => r.id !== id);
    if (db.routes.length === initialCount) {
      return false;
    }
    db.stops = db.stops.filter((s) => s.route_id !== id);
    db.saved_trips = db.saved_trips.filter((t) => t.route_id !== id);
    if (Array.isArray(db.check_ins)) {
      db.check_ins = db.check_ins.filter((c) => c.route_id !== id);
    }
    return true;
  });
}

export async function forkRoute(
  sourceRouteId: string,
  newCreatorId: string,
  overrides: Partial<
    Pick<Route, 'title' | 'description' | 'origin_city' | 'is_published'>
  > = {},
): Promise<RouteWithDetails | null> {
  const source = await getRouteById(sourceRouteId);
  if (!source) {
    return null;
  }

  return createRoute({
    creator_id: newCreatorId,
    forked_from_id: source.id,
    title: overrides.title ?? `${source.title} (Fork)`,
    description: overrides.description ?? source.description,
    origin_city: overrides.origin_city ?? source.origin_city,
    countries: [...source.countries],
    duration_days: source.duration_days,
    is_published: overrides.is_published ?? true,
    stops: source.stops.map((stop) => ({
      day_number: stop.day_number,
      order_index: stop.order_index,
      place_name: stop.place_name,
      city: stop.city,
      category: stop.category,
      lat: stop.lat,
      lng: stop.lng,
      cost_eur: stop.cost_eur,
      student_hack: stop.student_hack,
      affiliate_url: stop.affiliate_url,
      notes: stop.notes,
    })),
  });
}

// ---------------------------------------------------------------------------
// Saved Trips & Buddy Matching
// ---------------------------------------------------------------------------

export interface SavedTripFilterOptions {
  userId?: string;
  routeId?: string;
  openToBuddyOnly?: boolean;
}

export async function getSavedTrips(
  filters: SavedTripFilterOptions = {},
): Promise<SavedTripWithDetails[]> {
  const db = await readDb();

  let trips = db.saved_trips;
  if (filters.userId) {
    trips = trips.filter((t) => t.user_id === filters.userId);
  }
  if (filters.routeId) {
    trips = trips.filter((t) => t.route_id === filters.routeId);
  }
  if (filters.openToBuddyOnly) {
    trips = trips.filter((t) => t.open_to_buddy);
  }

  const hydrated: SavedTripWithDetails[] = [];
  for (const trip of trips) {
    const user = db.profiles.find((p) => p.id === trip.user_id);
    const rawRoute = db.routes.find((r) => r.id === trip.route_id);
    const route = rawRoute ? hydrateRoute(db, rawRoute) : null;
    if (user && route) {
      hydrated.push({
        ...trip,
        user,
        route,
      });
    }
  }

  return hydrated.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export interface SaveTripInput {
  user_id: string;
  route_id: string;
  planned_start_date?: string | null;
  planned_end_date?: string | null;
  open_to_buddy?: boolean;
}

export async function saveTrip(input: SaveTripInput): Promise<SavedTrip> {
  return mutateDb((db) => {
    const userExists = db.profiles.some((p) => p.id === input.user_id);
    if (!userExists) {
      throw new Error(`Profile "${input.user_id}" not found`);
    }
    const routeExists = db.routes.some((r) => r.id === input.route_id);
    if (!routeExists) {
      throw new Error(`Route "${input.route_id}" not found`);
    }

    const existingIndex = db.saved_trips.findIndex(
      (t) => t.user_id === input.user_id && t.route_id === input.route_id,
    );

    if (existingIndex !== -1) {
      const existing = db.saved_trips[existingIndex];
      const updated: SavedTrip = {
        ...existing,
        planned_start_date:
          input.planned_start_date !== undefined
            ? input.planned_start_date
            : existing.planned_start_date,
        planned_end_date:
          input.planned_end_date !== undefined
            ? input.planned_end_date
            : existing.planned_end_date,
        open_to_buddy:
          input.open_to_buddy !== undefined
            ? input.open_to_buddy
            : existing.open_to_buddy,
      };
      db.saved_trips[existingIndex] = updated;
      return updated;
    }

    const created: SavedTrip = {
      id: `saved-trip-${crypto.randomUUID()}`,
      user_id: input.user_id,
      route_id: input.route_id,
      planned_start_date: input.planned_start_date ?? null,
      planned_end_date: input.planned_end_date ?? null,
      open_to_buddy: input.open_to_buddy ?? false,
      created_at: new Date().toISOString(),
    };

    db.saved_trips.push(created);
    return created;
  });
}

export async function deleteSavedTrip(id: string): Promise<boolean> {
  return mutateDb((db) => {
    const initialLength = db.saved_trips.length;
    db.saved_trips = db.saved_trips.filter((t) => t.id !== id);
    return db.saved_trips.length !== initialLength;
  });
}

export async function getBuddyMatchesForRoute(
  routeId: string,
  excludeUserId?: string,
): Promise<SavedTripWithDetails[]> {
  const matches = await getSavedTrips({
    routeId,
    openToBuddyOnly: true,
  });
  if (!excludeUserId) {
    return matches;
  }
  return matches.filter((m) => m.user_id !== excludeUserId);
}

// ---------------------------------------------------------------------------
// Route Price Check-ins (Field Verifications)
// ---------------------------------------------------------------------------

export async function getRouteCheckIns(
  routeId: string,
): Promise<RouteCheckInWithUser[]> {
  const db = await readDb();
  const list = (db.check_ins ?? []).filter((c) => c.route_id === routeId);

  const hydrated: RouteCheckInWithUser[] = [];
  for (const item of list) {
    const user = db.profiles.find((p) => p.id === item.user_id);
    if (user) {
      hydrated.push({ ...item, user });
    }
  }

  return hydrated.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export interface CreateCheckInInput {
  route_id: string;
  user_id: string;
  visited_month: string;
  price_still_accurate: boolean;
  actual_total_eur?: number | null;
  note: string;
}

export async function createRouteCheckIn(
  input: CreateCheckInInput,
): Promise<RouteCheckInWithUser> {
  return mutateDb((db) => {
    const user = db.profiles.find((p) => p.id === input.user_id);
    if (!user) {
      throw new Error(`Profile "${input.user_id}" not found`);
    }
    const routeExists = db.routes.some((r) => r.id === input.route_id);
    if (!routeExists) {
      throw new Error(`Route "${input.route_id}" not found`);
    }

    const created: RouteCheckIn = {
      id: `checkin-${crypto.randomUUID()}`,
      route_id: input.route_id,
      user_id: input.user_id,
      visited_month: input.visited_month.trim(),
      price_still_accurate: Boolean(input.price_still_accurate),
      actual_total_eur:
        input.actual_total_eur !== undefined &&
        input.actual_total_eur !== null &&
        Number.isFinite(input.actual_total_eur)
          ? Math.max(0, Math.round(input.actual_total_eur * 100) / 100)
          : null,
      note: input.note.trim(),
      created_at: new Date().toISOString(),
    };

    const existing = db.check_ins ?? [];
    db.check_ins = [created, ...existing];

    return { ...created, user };
  });
}
