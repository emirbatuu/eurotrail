import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { getProfileById } from '@/lib/db/store';
import type { Profile } from '@/lib/types/database';

export const SESSION_COOKIE_NAME = 'eurotrail_user_id';

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET?.trim() ||
    'eurotrail-dev-fallback-secret-set-SESSION_SECRET-in-prod'
  );
}

function signUserId(userId: string): string {
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(userId)
    .digest('base64url');
  return `${userId}.${sig}`;
}

function verifySignedToken(raw: string): string | null {
  const dotIdx = raw.lastIndexOf('.');
  if (dotIdx <= 0) {
    // Allow legacy unsigned local dev cookies only outside production
    if (process.env.NODE_ENV !== 'production' && raw.startsWith('profile-')) {
      return raw;
    }
    return null;
  }

  const userId = raw.slice(0, dotIdx);
  const providedSig = raw.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(userId)
    .digest('base64url');

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  return userId;
}

/**
 * Reads and verifies the HMAC-signed `eurotrail_user_id` session cookie.
 */
export async function getSessionUserId(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value?.trim();
  if (!raw) return null;
  return verifySignedToken(raw);
}

/**
 * Sets an HMAC-SHA256 signed `eurotrail_user_id` session cookie.
 */
export async function setSessionUserId(userId: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, signUserId(userId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

/**
 * Clears the `eurotrail_user_id` session cookie.
 */
export async function clearSessionUserId(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Resolves the currently signed-in student Profile from the active store.
 */
export async function getCurrentProfile(): Promise<Profile | null> {
  const userId = await getSessionUserId();
  if (!userId) {
    return null;
  }
  return getProfileById(userId);
}

/**
 * Resolves the active Profile or throws if there is no valid session.
 */
export async function requireCurrentProfile(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) {
    throw new Error('Authentication required: no active EuroTrail session.');
  }
  return profile;
}
