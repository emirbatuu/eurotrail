import { NextRequest, NextResponse } from 'next/server';
import { getCurrentProfile } from '@/lib/auth/session';
import {
  createRoute,
  getRoutes,
  type NewRouteStopInput,
} from '@/lib/db/store';
import type { BudgetTier, StopCategory } from '@/lib/types/database';
import { STOP_CATEGORIES } from '@/lib/utils/budgetHelpers';

const VALID_TIERS: readonly BudgetTier[] = [
  'under_100',
  '100_200',
  '200_350',
  '350_plus',
];

function isValidTier(value: string): value is BudgetTier {
  return (VALID_TIERS as readonly string[]).includes(value);
}

function isValidCategory(value: unknown): value is StopCategory {
  return (
    typeof value === 'string' &&
    (STOP_CATEGORIES as readonly string[]).includes(value)
  );
}

function sanitizeOptionalUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const rawTier = params.get('tier')?.trim() ?? '';
    const country = params.get('country')?.trim() || undefined;
    const search = params.get('search')?.trim() || undefined;
    const creatorId = params.get('creatorId')?.trim() || undefined;

    const tier = rawTier && isValidTier(rawTier) ? rawTier : undefined;

    const routes = await getRoutes({
      tier,
      country,
      search,
      creatorId,
    });

    return NextResponse.json({ routes });
  } catch (error) {
    console.error('[GET /api/routes] Error:', error);
    return NextResponse.json(
      { error: 'Failed to load routes.' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json(
        { error: 'Authentication required. Please sign in with your .edu email.' },
        { status: 401 },
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON request body.' },
        { status: 400 },
      );
    }

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description =
      typeof body.description === 'string' ? body.description.trim() : '';
    const origin_city =
      typeof body.origin_city === 'string' ? body.origin_city.trim() : '';
    const rawCountries = Array.isArray(body.countries) ? body.countries : [];
    const countries = Array.from(
      new Set(
        rawCountries
          .filter((c): c is string => typeof c === 'string')
          .map((c) => c.trim())
          .filter(Boolean),
      ),
    );
    const duration_days = Number(body.duration_days);
    const is_published =
      typeof body.is_published === 'boolean' ? body.is_published : true;
    const rawStops = Array.isArray(body.stops) ? body.stops : [];

    if (title.length < 3) {
      return NextResponse.json(
        { error: 'Route title must be at least 3 characters.' },
        { status: 400 },
      );
    }
    if (!description) {
      return NextResponse.json(
        { error: 'Please provide a short route description.' },
        { status: 400 },
      );
    }
    if (!origin_city) {
      return NextResponse.json(
        { error: 'Origin city is required.' },
        { status: 400 },
      );
    }
    if (countries.length === 0) {
      return NextResponse.json(
        { error: 'Please include at least one country.' },
        { status: 400 },
      );
    }
    if (!Number.isFinite(duration_days) || duration_days < 1 || duration_days > 60) {
      return NextResponse.json(
        { error: 'Duration days must be between 1 and 60.' },
        { status: 400 },
      );
    }
    if (rawStops.length === 0) {
      return NextResponse.json(
        { error: 'Add at least one itemized stop to publish your route.' },
        { status: 400 },
      );
    }

    const validatedStops: NewRouteStopInput[] = [];
    for (let i = 0; i < rawStops.length; i++) {
      const raw = rawStops[i] as Record<string, unknown>;
      const day_number = Number(raw.day_number);
      const order_index = Number(raw.order_index ?? i + 1);
      const place_name =
        typeof raw.place_name === 'string' ? raw.place_name.trim() : '';
      const city = typeof raw.city === 'string' ? raw.city.trim() : '';
      const category = raw.category;
      const lat = Number(raw.lat);
      const lng = Number(raw.lng);
      const cost_eur = Number(raw.cost_eur ?? 0);

      if (!place_name) {
        return NextResponse.json(
          { error: `Stop #${i + 1} is missing a place name.` },
          { status: 400 },
        );
      }
      if (!city) {
        return NextResponse.json(
          { error: `Stop "${place_name}" is missing a city.` },
          { status: 400 },
        );
      }
      if (!isValidCategory(category)) {
        return NextResponse.json(
          { error: `Stop "${place_name}" has an invalid category.` },
          { status: 400 },
        );
      }
      if (!Number.isFinite(day_number) || day_number < 1) {
        return NextResponse.json(
          { error: `Stop "${place_name}" must belong to Day 1 or higher.` },
          { status: 400 },
        );
      }
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        return NextResponse.json(
          { error: `Stop "${place_name}" requires valid map coordinates.` },
          { status: 400 },
        );
      }
      if (!Number.isFinite(cost_eur) || cost_eur < 0) {
        return NextResponse.json(
          { error: `Stop "${place_name}" has an invalid Euro cost.` },
          { status: 400 },
        );
      }

      const rawAffiliate =
        typeof raw.affiliate_url === 'string' ? raw.affiliate_url.trim() : '';
      const affiliate_url = sanitizeOptionalUrl(rawAffiliate);
      if (rawAffiliate && !affiliate_url) {
        return NextResponse.json(
          {
            error: `Stop "${place_name}" booking link must start with http:// or https://.`,
          },
          { status: 400 },
        );
      }

      validatedStops.push({
        day_number: Math.round(day_number),
        order_index: Number.isFinite(order_index)
          ? Math.max(1, Math.round(order_index))
          : i + 1,
        place_name,
        city,
        category,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        cost_eur: Math.round(cost_eur * 100) / 100,
        student_hack:
          typeof raw.student_hack === 'string' && raw.student_hack.trim()
            ? raw.student_hack.trim()
            : null,
        affiliate_url,
        notes:
          typeof raw.notes === 'string' && raw.notes.trim()
            ? raw.notes.trim()
            : null,
      });
    }

    const effectiveDuration = Math.max(
      Math.round(duration_days),
      ...validatedStops.map((s) => s.day_number),
    );

    const route = await createRoute({
      creator_id: profile.id,
      title,
      description,
      origin_city,
      countries,
      duration_days: effectiveDuration,
      is_published,
      stops: validatedStops,
    });

    return NextResponse.json({ route }, { status: 201 });
  } catch (error) {
    console.error('[POST /api/routes] Error:', error);
    return NextResponse.json(
      { error: 'Failed to create route.' },
      { status: 500 },
    );
  }
}
