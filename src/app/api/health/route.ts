import { NextResponse } from 'next/server';
import {
  canUseDemoOtp,
  hasStrongSessionSecret,
  isEmailProviderConfigured,
  isStrictProdEnabled,
} from '@/lib/auth/config';
import { checkStorageHealth } from '@/lib/db/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const storageHealth = await checkStorageHealth();
  const strictProd = isStrictProdEnabled(process.env);
  const emailConfigured = isEmailProviderConfigured(process.env);
  const sessionSecretConfigured = hasStrongSessionSecret(process.env);
  const demoOtpDisabled = !canUseDemoOtp(process.env);

  const prodReady =
    storageHealth.storage === 'postgres' &&
    storageHealth.dbConnected &&
    emailConfigured &&
    sessionSecretConfigured &&
    demoOtpDisabled;

  const healthy = storageHealth.dbConnected && (!strictProd || prodReady);

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      prodReady,
      strictProd,
      storage: storageHealth.storage,
      dbConnected: storageHealth.dbConnected,
      emailConfigured,
      sessionSecretConfigured,
      demoOtpDisabled,
    },
    {
      status: healthy ? 200 : 503,
      headers: { 'Cache-Control': 'no-store' },
    },
  );
}
