import { NextResponse } from 'next/server';
import { setSessionUserId } from '@/lib/auth/session';
import {
  consumeOtpCode,
  getProfileByEmail,
  upsertProfile,
} from '@/lib/db/store';
import {
  inferProfileDefaultsFromEmail,
  validateEduEmail,
} from '@/lib/utils/eduValidator';

interface VerifyOtpRequestBody {
  email?: unknown;
  otp?: unknown;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as VerifyOtpRequestBody;
    const rawEmail = typeof body.email === 'string' ? body.email : '';
    const rawOtp = typeof body.otp === 'string' ? body.otp : '';

    const validation = validateEduEmail(rawEmail);
    if (!validation.valid) {
      return NextResponse.json(
        {
          ok: false,
          error: validation.reason ?? 'Invalid academic email address.',
        },
        { status: 400 },
      );
    }

    if (!/^\d{6}$/.test(rawOtp.trim())) {
      return NextResponse.json(
        { ok: false, error: 'Please enter the 6-digit verification code.' },
        { status: 400 },
      );
    }

    const otpCheck = await consumeOtpCode(validation.normalizedEmail, rawOtp);
    if (!otpCheck.ok) {
      return NextResponse.json(
        { ok: false, error: otpCheck.error },
        { status: 400 },
      );
    }

    let profile = await getProfileByEmail(validation.normalizedEmail);
    let isNewUser = false;

    if (!profile) {
      isNewUser = true;
      const defaults = inferProfileDefaultsFromEmail(validation.normalizedEmail);
      profile = await upsertProfile({
        edu_email: validation.normalizedEmail,
        full_name: defaults.fullName,
        home_university: defaults.homeUniversity,
        host_city: defaults.hostCity,
        host_country: defaults.hostCountry,
        instagram_handle: null,
        is_verified_student: true,
      });
    }

    await setSessionUserId(profile.id);

    return NextResponse.json({
      ok: true,
      profile,
      isNewUser,
    });
  } catch (error) {
    console.error('Error in POST /api/auth/verify-otp:', error);
    return NextResponse.json(
      { ok: false, error: 'Failed to verify code. Please try again.' },
      { status: 500 },
    );
  }
}
