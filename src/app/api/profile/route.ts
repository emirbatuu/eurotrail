import { NextResponse } from 'next/server';
import { getCurrentProfile } from '@/lib/auth/session';
import { getRoutes, getSavedTrips, upsertProfile } from '@/lib/db/store';

interface UpdateProfileBody {
  full_name?: unknown;
  home_university?: unknown;
  host_city?: unknown;
  host_country?: unknown;
  instagram_handle?: unknown;
}

export async function GET() {
  try {
    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json(
        { ok: false, error: 'Unauthorized. Please sign in with your student email.' },
        { status: 401 },
      );
    }

    const [createdRoutes, savedTrips] = await Promise.all([
      getRoutes({ creatorId: profile.id, includeUnpublished: true }),
      getSavedTrips({ userId: profile.id }),
    ]);

    return NextResponse.json({
      ok: true,
      profile,
      createdRoutes,
      savedTrips,
    });
  } catch (error) {
    console.error('Error in GET /api/profile:', error);
    return NextResponse.json(
      { ok: false, error: 'Failed to load profile.' },
      { status: 500 },
    );
  }
}

async function handleProfileUpdate(request: Request) {
  try {
    const currentProfile = await getCurrentProfile();
    if (!currentProfile) {
      return NextResponse.json(
        { ok: false, error: 'Unauthorized. Please sign in first.' },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as UpdateProfileBody;

    const full_name =
      typeof body.full_name === 'string'
        ? body.full_name.trim()
        : currentProfile.full_name;
    const home_university =
      typeof body.home_university === 'string'
        ? body.home_university.trim()
        : currentProfile.home_university;
    const host_city =
      typeof body.host_city === 'string'
        ? body.host_city.trim()
        : currentProfile.host_city;
    const host_country =
      typeof body.host_country === 'string'
        ? body.host_country.trim()
        : currentProfile.host_country;

    let instagram_handle: string | null = currentProfile.instagram_handle;
    if (body.instagram_handle === null) {
      instagram_handle = null;
    } else if (typeof body.instagram_handle === 'string') {
      const cleaned = body.instagram_handle.trim();
      if (!cleaned) {
        instagram_handle = null;
      } else {
        instagram_handle = cleaned.startsWith('@') ? cleaned : `@${cleaned}`;
      }
    }

    if (!full_name) {
      return NextResponse.json(
        { ok: false, error: 'Full name is required.' },
        { status: 400 },
      );
    }

    if (!home_university) {
      return NextResponse.json(
        { ok: false, error: 'Home university is required.' },
        { status: 400 },
      );
    }

    if (!host_city || !host_country) {
      return NextResponse.json(
        { ok: false, error: 'Host city and host country are required.' },
        { status: 400 },
      );
    }

    const updatedProfile = await upsertProfile({
      id: currentProfile.id,
      edu_email: currentProfile.edu_email,
      full_name,
      home_university,
      host_city,
      host_country,
      instagram_handle,
      is_verified_student: currentProfile.is_verified_student,
    });

    return NextResponse.json({
      ok: true,
      profile: updatedProfile,
    });
  } catch (error) {
    console.error('Error updating /api/profile:', error);
    return NextResponse.json(
      { ok: false, error: 'Failed to update profile.' },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  return handleProfileUpdate(request);
}

export async function PATCH(request: Request) {
  return handleProfileUpdate(request);
}
