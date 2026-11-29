import { NextResponse } from 'next/server';
import { getCurrentProfile } from '@/lib/auth/session';
import {
  deleteRoute,
  getRouteById,
  updateRoute,
  type NewRouteStopInput,
  type UpdateRouteInput,
} from '@/lib/db/store';
import type { StopCategory } from '@/lib/types/database';

const VALID_CATEGORIES = new Set<StopCategory>([
  'transport',
  'stay',
  'food',
  'activity',
]);

interface RouteContext {
  params: Promise<{ id: string }>;
}

function parseStops(rawStops: unknown): NewRouteStopInput[] | null {
  if (!Array.isArray(rawStops)) {
    return null;
  }

  const parsed: NewRouteStopInput[] = [];
  for (let i = 0; i < rawStops.length; i += 1) {
    const item = rawStops[i];
    if (!item || typeof item !== 'object') {
      return null;
    }
    const s = item as Record<string, unknown>;
    const placeName = typeof s.place_name === 'string' ? s.place_name.trim() : '';
    const city = typeof s.city === 'string' ? s.city.trim() : '';
    const category = s.category as StopCategory;
    const dayNumber = Number(s.day_number);
    const orderIndex =
      s.order_index !== undefined ? Number(s.order_index) : i + 1;
    const lat = Number(s.lat);
    const lng = Number(s.lng);
    const costEur = Number(s.cost_eur);

    if (
      !placeName ||
      !city ||
      !VALID_CATEGORIES.has(category) ||
      !Number.isFinite(dayNumber) ||
      dayNumber < 1 ||
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180 ||
      !Number.isFinite(costEur) ||
      costEur < 0
    ) {
      return null;
    }

    parsed.push({
      id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : undefined,
      day_number: Math.round(dayNumber),
      order_index: Number.isFinite(orderIndex) ? Math.round(orderIndex) : i + 1,
      place_name: placeName,
      city,
      category,
      lat,
      lng,
      cost_eur: Math.round(costEur * 100) / 100,
      student_hack:
        typeof s.student_hack === 'string' && s.student_hack.trim()
          ? s.student_hack.trim()
          : null,
      affiliate_url:
        typeof s.affiliate_url === 'string' && s.affiliate_url.trim()
          ? s.affiliate_url.trim()
          : null,
      notes:
        typeof s.notes === 'string' && s.notes.trim() ? s.notes.trim() : null,
    });
  }

  return parsed;
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const route = await getRouteById(id);
  if (!route) {
    return NextResponse.json({ error: 'Route not found' }, { status: 404 });
  }
  return NextResponse.json({ route });
}

export async function PUT(request: Request, context: RouteContext) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const existing = await getRouteById(id);
  if (!existing) {
    return NextResponse.json({ error: 'Route not found' }, { status: 404 });
  }

  if (existing.creator_id !== profile.id) {
    return NextResponse.json(
      { error: 'Forbidden: only the route creator can edit this route' },
      { status: 403 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const patch: UpdateRouteInput = {};

  if (body.title !== undefined) {
    if (typeof body.title !== 'string' || body.title.trim().length < 3) {
      return NextResponse.json(
        { error: 'Route title must be at least 3 characters' },
        { status: 400 },
      );
    }
    patch.title = body.title.trim();
  }

  if (body.description !== undefined) {
    if (typeof body.description !== 'string') {
      return NextResponse.json(
        { error: 'Description must be a string' },
        { status: 400 },
      );
    }
    patch.description = body.description.trim();
  }

  if (body.origin_city !== undefined) {
    if (
      typeof body.origin_city !== 'string' ||
      body.origin_city.trim().length < 2
    ) {
      return NextResponse.json(
        { error: 'Origin city must be at least 2 characters' },
        { status: 400 },
      );
    }
    patch.origin_city = body.origin_city.trim();
  }

  if (body.countries !== undefined) {
    if (!Array.isArray(body.countries)) {
      return NextResponse.json(
        { error: 'Countries must be an array of strings' },
        { status: 400 },
      );
    }
    const countries = body.countries
      .filter((c): c is string => typeof c === 'string')
      .map((c) => c.trim())
      .filter(Boolean);
    if (countries.length === 0) {
      return NextResponse.json(
        { error: 'At least one country is required' },
        { status: 400 },
      );
    }
    patch.countries = countries;
  }

  if (body.duration_days !== undefined) {
    const days = Number(body.duration_days);
    if (!Number.isFinite(days) || days < 1 || days > 60) {
      return NextResponse.json(
        { error: 'Duration must be between 1 and 60 days' },
        { status: 400 },
      );
    }
    patch.duration_days = Math.round(days);
  }

  if (body.is_published !== undefined) {
    patch.is_published = Boolean(body.is_published);
  }

  if (body.stops !== undefined) {
    const parsedStops = parseStops(body.stops);
    if (!parsedStops || parsedStops.length === 0) {
      return NextResponse.json(
        {
          error:
            'Stops must be a non-empty array with valid place name, city, category, coordinates, and cost',
        },
        { status: 400 },
      );
    }
    patch.stops = parsedStops;
  }

  const updated = await updateRoute(id, patch);
  if (!updated) {
    return NextResponse.json({ error: 'Route not found' }, { status: 404 });
  }

  return NextResponse.json({ route: updated });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const existing = await getRouteById(id);
  if (!existing) {
    return NextResponse.json({ error: 'Route not found' }, { status: 404 });
  }

  if (existing.creator_id !== profile.id) {
    return NextResponse.json(
      { error: 'Forbidden: only the route creator can delete this route' },
      { status: 403 },
    );
  }

  const removed = await deleteRoute(id);
  if (!removed) {
    return NextResponse.json({ error: 'Route not found' }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
