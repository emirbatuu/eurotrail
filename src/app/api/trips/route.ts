import { NextResponse } from 'next/server';
import { getCurrentProfile } from '@/lib/auth/session';
import {
  deleteSavedTrip,
  getRouteById,
  getSavedTrips,
  saveTrip,
} from '@/lib/db/store';
import type { SavedTripWithDetails } from '@/lib/types/database';

export interface BuddyMatchSummary {
  id: string;
  user_id: string;
  route_id: string;
  planned_start_date: string | null;
  planned_end_date: string | null;
  open_to_buddy: boolean;
  overlaps_dates: boolean;
  user: {
    id: string;
    full_name: string;
    home_university: string;
    host_city: string;
    host_country: string;
    instagram_handle: string | null;
    is_verified_student: boolean;
  };
}

function parseDateValue(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const ms = Date.parse(`${trimmed}T00:00:00Z`);
  return Number.isNaN(ms) ? null : ms;
}

function datesOverlap(
  startA: string | null | undefined,
  endA: string | null | undefined,
  startB: string | null | undefined,
  endB: string | null | undefined,
): boolean {
  const sA = parseDateValue(startA);
  const eA = parseDateValue(endA) ?? sA;
  const sB = parseDateValue(startB);
  const eB = parseDateValue(endB) ?? sB;

  if (sA === null || eA === null || sB === null || eB === null) {
    return false;
  }

  return sA <= eB && sB <= eA;
}

function buildBuddyList(
  trips: SavedTripWithDetails[],
  excludeUserId: string | null,
  referenceStart: string | null,
  referenceEnd: string | null,
): BuddyMatchSummary[] {
  return trips
    .filter(
      (t) =>
        t.open_to_buddy &&
        t.user.is_verified_student &&
        t.user_id !== excludeUserId,
    )
    .map((t) => ({
      id: t.id,
      user_id: t.user_id,
      route_id: t.route_id,
      planned_start_date: t.planned_start_date,
      planned_end_date: t.planned_end_date,
      open_to_buddy: t.open_to_buddy,
      overlaps_dates: datesOverlap(
        referenceStart,
        referenceEnd,
        t.planned_start_date,
        t.planned_end_date,
      ),
      user: {
        id: t.user.id,
        full_name: t.user.full_name,
        home_university: t.user.home_university,
        host_city: t.user.host_city,
        host_country: t.user.host_country,
        instagram_handle: t.user.instagram_handle,
        is_verified_student: t.user.is_verified_student,
      },
    }))
    .sort((a, b) => {
      if (a.overlaps_dates !== b.overlaps_dates) {
        return a.overlaps_dates ? -1 : 1;
      }
      const aStart = a.planned_start_date ?? '9999-12-31';
      const bStart = b.planned_start_date ?? '9999-12-31';
      return aStart.localeCompare(bStart);
    });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const routeId = url.searchParams.get('routeId')?.trim() || null;
  const queryStart = url.searchParams.get('startDate')?.trim() || null;
  const queryEnd = url.searchParams.get('endDate')?.trim() || null;

  const profile = await getCurrentProfile();

  if (routeId) {
    const routeTrips = await getSavedTrips({ routeId });
    const myTrip = profile
      ? routeTrips.find((t) => t.user_id === profile.id) ?? null
      : null;

    const refStart = queryStart ?? myTrip?.planned_start_date ?? null;
    const refEnd = queryEnd ?? myTrip?.planned_end_date ?? null;

    const buddies = buildBuddyList(
      routeTrips,
      profile?.id ?? null,
      refStart,
      refEnd,
    );

    return NextResponse.json({
      myTrip: myTrip
        ? {
            id: myTrip.id,
            user_id: myTrip.user_id,
            route_id: myTrip.route_id,
            planned_start_date: myTrip.planned_start_date,
            planned_end_date: myTrip.planned_end_date,
            open_to_buddy: myTrip.open_to_buddy,
            created_at: myTrip.created_at,
          }
        : null,
      buddies,
    });
  }

  if (!profile) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 },
    );
  }

  const trips = await getSavedTrips({ userId: profile.id });
  return NextResponse.json({ trips });
}

export async function POST(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      { error: 'Sign in with a verified student email to save trips' },
      { status: 401 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const routeId = typeof body.route_id === 'string' ? body.route_id.trim() : '';
  if (!routeId) {
    return NextResponse.json(
      { error: 'route_id is required' },
      { status: 400 },
    );
  }

  const route = await getRouteById(routeId);
  if (!route) {
    return NextResponse.json({ error: 'Route not found' }, { status: 404 });
  }

  const startDate =
    typeof body.planned_start_date === 'string' &&
    body.planned_start_date.trim()
      ? body.planned_start_date.trim()
      : null;
  const endDate =
    typeof body.planned_end_date === 'string' && body.planned_end_date.trim()
      ? body.planned_end_date.trim()
      : null;

  if (startDate && parseDateValue(startDate) === null) {
    return NextResponse.json(
      { error: 'planned_start_date must be YYYY-MM-DD' },
      { status: 400 },
    );
  }
  if (endDate && parseDateValue(endDate) === null) {
    return NextResponse.json(
      { error: 'planned_end_date must be YYYY-MM-DD' },
      { status: 400 },
    );
  }
  if (startDate && endDate && endDate < startDate) {
    return NextResponse.json(
      { error: 'End date must be on or after start date' },
      { status: 400 },
    );
  }

  const openToBuddy = Boolean(body.open_to_buddy);

  const saved = await saveTrip({
    user_id: profile.id,
    route_id: routeId,
    planned_start_date: startDate,
    planned_end_date: endDate,
    open_to_buddy: openToBuddy,
  });

  const routeTrips = await getSavedTrips({ routeId });
  const buddies = buildBuddyList(routeTrips, profile.id, startDate, endDate);

  return NextResponse.json({ trip: saved, buddies });
}

export async function DELETE(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 },
    );
  }

  const url = new URL(request.url);
  const tripId = url.searchParams.get('id')?.trim() || null;
  const routeId = url.searchParams.get('routeId')?.trim() || null;

  if (!tripId && !routeId) {
    return NextResponse.json(
      { error: 'Provide either id or routeId query parameter' },
      { status: 400 },
    );
  }

  const myTrips = await getSavedTrips({ userId: profile.id });
  const target = myTrips.find(
    (t) => (tripId && t.id === tripId) || (routeId && t.route_id === routeId),
  );

  if (!target) {
    return NextResponse.json(
      { error: 'Saved trip not found' },
      { status: 404 },
    );
  }

  await deleteSavedTrip(target.id);
  return NextResponse.json({ ok: true });
}
