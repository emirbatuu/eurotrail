export const ALLOWED_ACADEMIC_TLDS = [
  '.edu.tr',
  '.ac.uk',
  '.edu',
  '.lv',
  '.pl',
  '.de',
  '.es',
  '.it',
  '.cz',
  '.lt',
  '.ee',
  '.fr',
  '.nl',
  '.pt',
  '.hu',
  '.hr',
  '.se',
  '.fi',
] as const;

export type AllowedAcademicTld = (typeof ALLOWED_ACADEMIC_TLDS)[number];

export interface EduValidationResult {
  valid: boolean;
  normalizedEmail: string;
  domain: string | null;
  matchedTld?: AllowedAcademicTld;
  reason?: string;
}

const BASIC_EMAIL_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

/**
 * Validates that an email address is well-formed and belongs to one of
 * EuroTrail's supported academic/European university domains.
 */
export function validateEduEmail(email: string): EduValidationResult {
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedEmail) {
    return {
      valid: false,
      normalizedEmail,
      domain: null,
      reason: 'Please enter your university email address.',
    };
  }

  if (normalizedEmail.includes('..') || !BASIC_EMAIL_REGEX.test(normalizedEmail)) {
    return {
      valid: false,
      normalizedEmail,
      domain: null,
      reason: 'Enter a valid email address (for example, name@university.edu).',
    };
  }

  const atIndex = normalizedEmail.lastIndexOf('@');
  const domain = normalizedEmail.slice(atIndex + 1);

  // Match longer multi-part academic TLDs (.edu.tr, .ac.uk) before shorter ones.
  const sortedTlds = [...ALLOWED_ACADEMIC_TLDS].sort(
    (a, b) => b.length - a.length,
  );

  for (const tld of sortedTlds) {
    if (domain.endsWith(tld) && domain.length > tld.length) {
      const hostPrefix = domain.slice(0, -tld.length);
      if (hostPrefix.length > 0 && !hostPrefix.endsWith('.')) {
        return {
          valid: true,
          normalizedEmail,
          domain,
          matchedTld: tld,
        };
      }
    }
  }

  return {
    valid: false,
    normalizedEmail,
    domain,
    reason: `Domain "@${domain}" is not an accepted university domain. Use an academic email ending in .edu, .edu.tr, .ac.uk, or a supported European domain (.pl, .de, .it, .es, .fr, .cz, .nl, .lv, .lt, .ee, .pt, .hu, .hr, .se, .fi).`,
  };
}

const TLD_COUNTRY_MAP: Record<string, { city: string; country: string }> = {
  '.edu': { city: 'Prague', country: 'Czechia' },
  '.edu.tr': { city: 'Istanbul', country: 'Turkey' },
  '.ac.uk': { city: 'London', country: 'United Kingdom' },
  '.lv': { city: 'Riga', country: 'Latvia' },
  '.pl': { city: 'Warsaw', country: 'Poland' },
  '.de': { city: 'Berlin', country: 'Germany' },
  '.es': { city: 'Madrid', country: 'Spain' },
  '.it': { city: 'Bologna', country: 'Italy' },
  '.cz': { city: 'Prague', country: 'Czechia' },
  '.lt': { city: 'Vilnius', country: 'Lithuania' },
  '.ee': { city: 'Tallinn', country: 'Estonia' },
  '.fr': { city: 'Paris', country: 'France' },
  '.nl': { city: 'Amsterdam', country: 'Netherlands' },
  '.pt': { city: 'Lisbon', country: 'Portugal' },
  '.hu': { city: 'Budapest', country: 'Hungary' },
  '.hr': { city: 'Zagreb', country: 'Croatia' },
  '.se': { city: 'Stockholm', country: 'Sweden' },
  '.fi': { city: 'Helsinki', country: 'Finland' },
};

function titleCaseWord(word: string): string {
  if (!word) return '';
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/**
 * Infers sensible initial student profile fields from an academic email
 * when a student signs in for the first time.
 */
export function inferProfileDefaultsFromEmail(email: string): {
  fullName: string;
  homeUniversity: string;
  hostCity: string;
  hostCountry: string;
} {
  const validation = validateEduEmail(email);
  const normalized = validation.normalizedEmail;
  const [localPart = 'student', domainPart = 'university.edu'] =
    normalized.split('@');

  const nameTokens = localPart
    .split(/[._+-]+/)
    .map((part) => part.replace(/\d+/g, ''))
    .filter((part) => part.length > 0)
    .slice(0, 3);

  const fullName =
    nameTokens.length > 0
      ? nameTokens.map(titleCaseWord).join(' ')
      : 'EuroTrail Student';

  const domainLabels = domainPart.split('.').filter(Boolean);
  const ignoredSubdomains = new Set([
    'student',
    'students',
    'studio',
    'mail',
    'campus',
    'my',
    'edu',
    'ac',
  ]);
  const primaryLabel =
    domainLabels.find((label) => !ignoredSubdomains.has(label)) ??
    domainLabels[0] ??
    'University';

  const homeUniversity = `${primaryLabel.toUpperCase()} University (${domainPart})`;
  const localeFallback =
    (validation.matchedTld && TLD_COUNTRY_MAP[validation.matchedTld]) || {
      city: 'Prague',
      country: 'Czechia',
    };

  return {
    fullName,
    homeUniversity,
    hostCity: localeFallback.city,
    hostCountry: localeFallback.country,
  };
}

// ---------------------------------------------------------------------------
// In-Memory Local Dev OTP Store (persisted on globalThis across HMR reloads)
// ---------------------------------------------------------------------------

export const OTP_TTL_SECONDS = 600; // 10 minutes

interface PendingOtpRecord {
  code: string;
  expiresAt: number;
  attempts: number;
}

const globalForOtp = globalThis as typeof globalThis & {
  __eurotrailOtpStore?: Map<string, PendingOtpRecord>;
};

function getOtpStore(): Map<string, PendingOtpRecord> {
  if (!globalForOtp.__eurotrailOtpStore) {
    globalForOtp.__eurotrailOtpStore = new Map<string, PendingOtpRecord>();
  }
  return globalForOtp.__eurotrailOtpStore;
}

function generateSixDigitOtp(): string {
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    const num = 100000 + (arr[0] % 900000);
    return num.toString();
  }
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export function issueOtpForEmail(normalizedEmail: string): {
  code: string;
  expiresAt: number;
  expiresInSeconds: number;
} {
  const store = getOtpStore();
  const code = generateSixDigitOtp();
  const expiresAt = Date.now() + OTP_TTL_SECONDS * 1000;

  store.set(normalizedEmail, {
    code,
    expiresAt,
    attempts: 0,
  });

  return {
    code,
    expiresAt,
    expiresInSeconds: OTP_TTL_SECONDS,
  };
}

export function verifyOtpForEmail(
  normalizedEmail: string,
  submittedOtp: string,
): { ok: true } | { ok: false; error: string } {
  const store = getOtpStore();
  const record = store.get(normalizedEmail);
  const cleanedOtp = submittedOtp.replace(/\s+/g, '');

  if (!record) {
    return {
      ok: false,
      error: 'No active verification code found for this email. Request a new code.',
    };
  }

  if (Date.now() > record.expiresAt) {
    store.delete(normalizedEmail);
    return {
      ok: false,
      error: 'This verification code has expired. Please request a fresh 6-digit code.',
    };
  }

  if (record.attempts >= 5) {
    store.delete(normalizedEmail);
    return {
      ok: false,
      error: 'Too many invalid attempts. Please request a new verification code.',
    };
  }

  if (record.code !== cleanedOtp) {
    record.attempts += 1;
    store.set(normalizedEmail, record);
    return {
      ok: false,
      error: 'Incorrect 6-digit code. Please double-check and try again.',
    };
  }

  store.delete(normalizedEmail);
  return { ok: true };
}
