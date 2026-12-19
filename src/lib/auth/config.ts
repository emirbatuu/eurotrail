export type EnvLike = Readonly<Record<string, string | undefined>>;

export const MIN_SESSION_SECRET_LENGTH = 32;

export function isStrictProdEnabled(env: EnvLike = process.env): boolean {
  return env.ENFORCE_STRICT_PROD?.trim().toLowerCase() === 'true';
}

export function isDatabaseConfigured(env: EnvLike = process.env): boolean {
  return Boolean(env.DATABASE_URL?.trim() || env.POSTGRES_URL?.trim());
}

export function isSmtpConfigured(env: EnvLike = process.env): boolean {
  return Boolean(env.SMTP_USER?.trim() && env.SMTP_PASS?.trim());
}

export function isResendConfigured(env: EnvLike = process.env): boolean {
  return Boolean(env.RESEND_API_KEY?.trim());
}

export function isEmailProviderConfigured(env: EnvLike = process.env): boolean {
  return isSmtpConfigured(env) || isResendConfigured(env);
}

export function hasStrongSessionSecret(env: EnvLike = process.env): boolean {
  const secret = env.SESSION_SECRET?.trim() ?? '';
  return secret.length >= MIN_SESSION_SECRET_LENGTH;
}

export function canUseDemoOtp(env: EnvLike = process.env): boolean {
  return !isStrictProdEnabled(env);
}

/**
 * Returns SESSION_SECRET when configured. In strict production mode
 * (`ENFORCE_STRICT_PROD=true`), refuses to start with a missing or weak secret.
 */
export function resolveSessionSecret(
  env: EnvLike = process.env,
  devFallback = 'eurotrail-dev-fallback-secret-set-SESSION_SECRET-in-prod',
): string {
  const secret = env.SESSION_SECRET?.trim() ?? '';
  if (secret.length >= MIN_SESSION_SECRET_LENGTH) {
    return secret;
  }
  if (isStrictProdEnabled(env)) {
    throw new Error(
      `SESSION_SECRET must be set to at least ${MIN_SESSION_SECRET_LENGTH} characters when ENFORCE_STRICT_PROD=true.`,
    );
  }
  if (secret.length > 0) {
    return secret;
  }
  return devFallback;
}
