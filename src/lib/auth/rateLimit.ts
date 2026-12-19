export interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

export interface RateLimitRule {
  key: string;
  maxRequests: number;
  windowMs: number;
}

export function consumeRateLimit(
  store: Map<string, RateLimitBucket>,
  rule: RateLimitRule,
  nowMs = Date.now(),
): RateLimitResult {
  const bucket = store.get(rule.key);
  if (!bucket || bucket.resetAt <= nowMs) {
    store.set(rule.key, { count: 1, resetAt: nowMs + rule.windowMs });
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: Math.max(0, rule.maxRequests - 1),
    };
  }

  if (bucket.count >= rule.maxRequests) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((bucket.resetAt - nowMs) / 1000),
    );
    return {
      allowed: false,
      retryAfterSeconds,
      remaining: 0,
    };
  }

  bucket.count += 1;
  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.max(0, rule.maxRequests - bucket.count),
  };
}

/**
 * Enforces multiple independent rate-limit buckets (e.g., per-email and per-IP).
 * Rejects immediately if any bucket is exhausted without inflating healthy buckets.
 */
export function checkCompositeRateLimits(
  store: Map<string, RateLimitBucket>,
  rules: ReadonlyArray<RateLimitRule>,
  nowMs = Date.now(),
): RateLimitResult {
  for (const rule of rules) {
    const bucket = store.get(rule.key);
    if (bucket && bucket.resetAt > nowMs && bucket.count >= rule.maxRequests) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((bucket.resetAt - nowMs) / 1000),
        ),
        remaining: 0,
      };
    }
  }

  let minRemaining = Number.POSITIVE_INFINITY;
  for (const rule of rules) {
    const res = consumeRateLimit(store, rule, nowMs);
    minRemaining = Math.min(minRemaining, res.remaining);
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Number.isFinite(minRemaining) ? minRemaining : 0,
  };
}
