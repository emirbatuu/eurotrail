'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  KeyRound,
  Loader2,
  Mail,
} from 'lucide-react';
import {
  ALLOWED_ACADEMIC_TLDS,
  validateEduEmail,
} from '@/lib/utils/eduValidator';
import { HERO_TRAIN_MEDIA } from '@/lib/utils/routeMedia';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';

interface DemoAccount {
  label: string;
  sublabel: string;
  email: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    label: 'Lina Kowalska',
    sublabel: 'Univ. of Warsaw',
    email: 'lina.kowalska@student.uw.edu.pl',
  },
  {
    label: 'Mateo Rossi',
    sublabel: 'Univ. of Bologna',
    email: 'mateo.rossi@studio.unibo.it',
  },
  {
    label: 'Alex Berg (New)',
    sublabel: 'TU Munich',
    email: 'alex.berg@tum.de',
  },
];

function getSafeNextPath(nextParam: string | null): string {
  if (!nextParam) return '/profile';
  const trimmed = nextParam.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  return '/profile';
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = useMemo(
    () => getSafeNextPath(searchParams.get('next')),
    [searchParams],
  );

  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [normalizedEmail, setNormalizedEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  const liveValidation = useMemo(() => {
    if (!email.trim()) return null;
    return validateEduEmail(email);
  }, [email]);

  async function requestOtp(targetEmail: string) {
    setError(null);
    setStatusMessage(null);

    const validation = validateEduEmail(targetEmail);
    if (!validation.valid) {
      setError(validation.reason ?? 'Please enter a valid academic email.');
      return;
    }

    setIsSending(true);
    try {
      const response = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: validation.normalizedEmail }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        email?: string;
        devOtp?: string;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setError(data.error ?? 'Could not send verification code.');
        return;
      }

      setNormalizedEmail(data.email ?? validation.normalizedEmail);
      setDevOtp(data.devOtp ?? null);
      setOtp('');
      setStep('otp');
      setStatusMessage(
        data.devOtp
          ? 'Your 6-digit code is ready below. Use the one-click demo fill to sign in right away.'
          : `We emailed a 6-digit verification code to ${data.email ?? validation.normalizedEmail}. Check your inbox.`,
      );
    } catch {
      setError('Network error while requesting verification code.');
    } finally {
      setIsSending(false);
    }
  }

  async function submitOtpVerification(codeToVerify: string) {
    setError(null);
    setStatusMessage(null);

    const cleaned = codeToVerify.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleaned)) {
      setError('Enter the 6-digit numeric code.');
      return;
    }

    setIsVerifying(true);
    try {
      const response = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail || email,
          otp: cleaned,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setError(data.error ?? 'Verification failed. Please check your code.');
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch {
      setError('Network error while verifying your code.');
    } finally {
      setIsVerifying(false);
    }
  }

  function handleEmailSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void requestOtp(email);
  }

  function handleOtpSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void submitOtpVerification(otp);
  }

  function handleQuickDemo(demoEmail: string) {
    setEmail(demoEmail);
    void requestOtp(demoEmail);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F2] text-[#1C1917]">
      <SiteHeader active="login" />

      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-16">
        {/* Left Editorial Photograph Column */}
        <div className="hidden lg:col-span-6 lg:block">
          <figure className="rounded-2xl border border-[#E5DEC9] bg-white p-3">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#EAE3D5]">
              <img
                src={HERO_TRAIN_MEDIA.src}
                alt={HERO_TRAIN_MEDIA.alt}
                className="h-full w-full object-cover"
              />
            </div>
            <figcaption className="mt-3 space-y-1 px-1">
              <p className="font-editorial text-xl font-semibold text-[#1C1917]">
                A quiet club for students actually taking the train.
              </p>
              <p className="text-sm leading-relaxed text-[#57534E]">
                One academic email unlocks route logging, forking, and travel buddy matching—no
                passwords, no spam, everything stored locally.
              </p>
            </figcaption>
          </figure>
        </div>

        {/* Right Passport Sign-in Card */}
        <div className="mx-auto w-full max-w-md lg:col-span-6">
          <div className="rounded-2xl border border-[#E5DEC9] bg-white p-6 sm:p-8 shadow-[0_18px_42px_-24px_rgba(28,25,23,0.18)]">
            <p className="font-mono text-[11px] font-medium tracking-[0.16em] text-[#C25934] uppercase">
              Student Verification
            </p>
            <h1 className="font-editorial mt-1.5 text-3xl font-semibold tracking-tight text-[#1C1917]">
              {step === 'email' ? 'Sign in with your university email' : 'Enter your 6-digit code'}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
              {step === 'email'
                ? 'We check your academic domain so every itinerary and buddy match comes from a real student.'
                : `Code generated for ${normalizedEmail}.`}
            </p>

            {error && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            {statusMessage && !error && (
              <div className="mt-5 rounded-xl border border-[#D4E3DC] bg-[#E8F0EC] px-3.5 py-2.5 text-xs text-[#1B4D3E]">
                {statusMessage}
              </div>
            )}

            {step === 'email' ? (
              <form onSubmit={handleEmailSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="edu-email"
                    className="block font-mono text-[11px] font-medium text-[#57534E] uppercase"
                  >
                    University email
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
                    <input
                      id="edu-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setError(null);
                      }}
                      placeholder="you@student.university.edu"
                      className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] py-2.5 pl-10 pr-4 text-sm text-[#1C1917] placeholder:text-[#8C857B] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
                    />
                  </div>
                  {liveValidation && (
                    <p
                      className={`mt-1.5 text-xs ${
                        liveValidation.valid ? 'text-[#1B4D3E]' : 'text-[#C25934]'
                      }`}
                    >
                      {liveValidation.valid
                        ? `Accepted academic domain (${liveValidation.domain})`
                        : liveValidation.reason}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSending}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1B4D3E] px-5 py-3 text-sm font-medium text-[#FAF7F2] transition-colors hover:bg-[#143B2F] disabled:opacity-60"
                >
                  {isSending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      Send 6-digit code
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>

                {/* Instant Demo Student Pills */}
                <div className="ticket-divider pt-5">
                  <p className="font-mono text-[10px] font-medium tracking-[0.14em] text-[#78716C] uppercase">
                    Quick local demo accounts
                  </p>
                  <div className="mt-2.5 grid gap-2">
                    {DEMO_ACCOUNTS.map((demo) => (
                      <button
                        key={demo.email}
                        type="button"
                        disabled={isSending}
                        onClick={() => handleQuickDemo(demo.email)}
                        className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2.5 text-left transition-colors hover:border-[#1B4D3E] hover:bg-white disabled:opacity-60"
                      >
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
                            {demo.label}
                            <BadgeCheck className="h-3.5 w-3.5 text-[#1B4D3E]" />
                          </p>
                          <p className="truncate font-mono text-[11px] text-[#78716C]">
                            {demo.email}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-medium text-[#1B4D3E]">
                          Use →
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </form>
            ) : (
              <div className="mt-6 space-y-5">
                {devOtp && (
                  <div className="rounded-xl border border-[#E8C6B6] bg-[#FBF0EB] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#C25934] uppercase">
                          Local Dev Mode OTP Code
                        </p>
                        <p className="mt-1 font-mono text-2xl font-bold tracking-[0.28em] text-[#1C1917]">
                          {devOtp}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isVerifying}
                        onClick={() => {
                          setOtp(devOtp);
                          void submitOtpVerification(devOtp);
                        }}
                        className="shrink-0 cursor-pointer rounded-full bg-[#C25934] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#A64726] disabled:opacity-60"
                      >
                        Fill &amp; Verify
                      </button>
                    </div>
                  </div>
                )}

                <form onSubmit={handleOtpSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="otp-code"
                      className="block font-mono text-[11px] font-medium text-[#57534E] uppercase"
                    >
                      Verification code
                    </label>
                    <div className="relative mt-1.5">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
                      <input
                        id="otp-code"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otp}
                        onChange={(e) =>
                          setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="000000"
                        className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] py-2.5 pl-10 pr-4 font-mono text-lg tracking-[0.35em] text-[#1C1917] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isVerifying || otp.length !== 6}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1B4D3E] px-5 py-3 text-sm font-medium text-[#FAF7F2] transition-colors hover:bg-[#143B2F] disabled:opacity-50"
                  >
                    {isVerifying ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      'Verify & Enter Passport'
                    )}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setDevOtp(null);
                    setError(null);
                    setStatusMessage(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Use a different university email
                </button>
              </div>
            )}

            <p className="mt-6 text-[11px] leading-relaxed text-[#78716C]">
              Supported domains:{' '}
              <span className="font-mono">
                {ALLOWED_ACADEMIC_TLDS.slice(0, 10).join(', ')}
              </span>{' '}
              and more European university TLDs.
            </p>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] font-mono text-xs text-[#78716C]">
          Loading student sign-in...
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
