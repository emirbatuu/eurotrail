import { NextResponse } from 'next/server';
import { getCurrentProfile } from '@/lib/auth/session';
import {
  createRouteCheckIn,
  getRouteById,
  getRouteCheckIns,
} from '@/lib/db/store';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const route = await getRouteById(id);
    if (!route) {
      return NextResponse.json({ error: 'Route not found' }, { status: 404 });
    }
    const checkIns = await getRouteCheckIns(id);
    return NextResponse.json({ checkIns });
  } catch (error) {
    console.error('GET /api/routes/[id]/checkins error:', error);
    return NextResponse.json(
      { error: 'Failed to load check-ins.' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json(
        { error: 'Sign in with a verified .edu email to log a field check-in.' },
        { status: 401 },
      );
    }

    const { id } = await params;
    const route = await getRouteById(id);
    if (!route) {
      return NextResponse.json({ error: 'Route not found' }, { status: 404 });
    }

    const body = (await request.json()) as {
      visited_month?: string;
      price_still_accurate?: boolean;
      actual_total_eur?: number | string | null;
      note?: string;
    };

    const note = typeof body.note === 'string' ? body.note.trim() : '';
    if (note.length < 6) {
      return NextResponse.json(
        { error: 'Please share a short note (at least 6 characters) from your trip.' },
        { status: 400 },
      );
    }

    const visitedMonth =
      typeof body.visited_month === 'string' &&
      /^\d{4}-\d{2}$/.test(body.visited_month.trim())
        ? body.visited_month.trim()
        : new Date().toISOString().slice(0, 7);

    let parsedActual: number | null = null;
    if (
      body.actual_total_eur !== undefined &&
      body.actual_total_eur !== null &&
      body.actual_total_eur !== ''
    ) {
      const n = Number(body.actual_total_eur);
      if (Number.isFinite(n) && n >= 0) {
        parsedActual = Math.round(n * 100) / 100;
      }
    }

    const checkIn = await createRouteCheckIn({
      route_id: id,
      user_id: profile.id,
      visited_month: visitedMonth,
      price_still_accurate: body.price_still_accurate !== false,
      actual_total_eur: parsedActual,
      note: note.slice(0, 400),
    });

    const checkIns = await getRouteCheckIns(id);
    return NextResponse.json({ checkIn, checkIns }, { status: 201 });
  } catch (error) {
    console.error('POST /api/routes/[id]/checkins error:', error);
    return NextResponse.json(
      { error: 'Failed to save check-in.' },
      { status: 500 },
    );
  }
}
