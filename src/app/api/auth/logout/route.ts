import { NextResponse } from 'next/server';
import { clearSessionUserId } from '@/lib/auth/session';

export async function POST() {
  try {
    await clearSessionUserId();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error in POST /api/auth/logout:', error);
    return NextResponse.json(
      { ok: false, error: 'Failed to clear session.' },
      { status: 500 },
    );
  }
}
