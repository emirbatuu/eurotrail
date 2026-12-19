import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { canUseDemoOtp } from '@/lib/auth/config';
import {
  checkCompositeRateLimits,
  type RateLimitBucket,
} from '@/lib/auth/rateLimit';
import { storeOtpCode } from '@/lib/db/store';
import { validateEduEmail } from '@/lib/utils/eduValidator';

interface SendOtpRequestBody {
  email?: unknown;
}

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_PER_EMAIL = 3;
const RATE_LIMIT_PER_IP = 10;
const OTP_TTL_SECONDS = 600;

const rateBuckets =
  (globalThis as { __eurotrailOtpRate?: Map<string, RateLimitBucket> })
    .__eurotrailOtpRate ?? new Map<string, RateLimitBucket>();
(
  globalThis as { __eurotrailOtpRate?: Map<string, RateLimitBucket> }
).__eurotrailOtpRate = rateBuckets;

function buildOtpEmailHtml(code: string): string {
  return `
    <div style="font-family:Georgia,serif;background:#FAF7F2;color:#1C1917;padding:32px;border-radius:16px;max-width:480px;margin:0 auto;border:1px solid #E5DEC9;">
      <p style="font-family:monospace;font-size:11px;letter-spacing:0.16em;color:#8C3B24;margin:0 0 8px;">EUROTRAIL · STUDENT FIELD NOTES</p>
      <h1 style="font-size:24px;margin:0 0 12px;color:#1C1917;">Your verification code</h1>
      <p style="font-family:sans-serif;font-size:14px;line-height:1.6;color:#57534E;margin:0 0 20px;">
        Enter this 6-digit code to sign in to your verified student passport. It expires in 10 minutes.
      </p>
      <div style="background:#FFFFFF;border:1px solid #E5DEC9;border-radius:12px;padding:18px;text-align:center;font-family:monospace;font-size:32px;font-weight:700;letter-spacing:0.28em;color:#1B4D3E;">
        ${code}
      </div>
      <p style="font-family:sans-serif;font-size:12px;color:#78716C;margin:20px 0 0;">
        If you didn't request this code, you can safely ignore this email.
      </p>
    </div>
  `;
}

async function sendOtpEmailViaSmtp(
  toEmail: string,
  code: string,
): Promise<{ sent: boolean; error?: string }> {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, '').trim();
  if (!smtpUser || !smtpPass) {
    return { sent: false };
  }

  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT?.trim() || '465');
  const fromAddress =
    process.env.SMTP_FROM?.trim() || `EuroTrail <${smtpUser}>`;

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: fromAddress,
      to: toEmail,
      subject: `Your EuroTrail sign-in code: ${code}`,
      text: `Your EuroTrail verification code is ${code}. It expires in 10 minutes.`,
      html: buildOtpEmailHtml(code),
    });

    return { sent: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { sent: false, error: message };
  }
}

async function sendOtpEmailViaResend(
  toEmail: string,
  code: string,
): Promise<{ sent: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false };
  }

  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || 'EuroTrail <onboarding@resend.dev>';

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      subject: `Your EuroTrail sign-in code: ${code}`,
      html: buildOtpEmailHtml(code),
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    return { sent: false, error: text || `Resend returned ${response.status}` };
  }

  return { sent: true };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as SendOtpRequestBody;
    const rawEmail = typeof body.email === 'string' ? body.email : '';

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

    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    const rateCheck = checkCompositeRateLimits(rateBuckets, [
      {
        key: `email:${validation.normalizedEmail}`,
        maxRequests: RATE_LIMIT_PER_EMAIL,
        windowMs: RATE_LIMIT_WINDOW_MS,
      },
      {
        key: `ip:${ip}`,
        maxRequests: RATE_LIMIT_PER_IP,
        windowMs: RATE_LIMIT_WINDOW_MS,
      },
    ]);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'Too many code requests. Please wait a few minutes and try again.',
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rateCheck.retryAfterSeconds) },
        },
      );
    }

    const code = String(crypto.randomInt(100000, 1000000));
    await storeOtpCode(validation.normalizedEmail, code, OTP_TTL_SECONDS);

    // 1. Prefer Gmail / Custom SMTP if configured (free, sends to any .edu inbox)
    const hasSmtp = Boolean(
      process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim(),
    );
    if (hasSmtp) {
      const delivery = await sendOtpEmailViaSmtp(
        validation.normalizedEmail,
        code,
      );
      if (!delivery.sent) {
        console.error('SMTP OTP delivery error:', delivery.error);
        return NextResponse.json(
          {
            ok: false,
            error:
              'Could not send verification email via SMTP. Please check your email settings.',
          },
          { status: 502 },
        );
      }

      return NextResponse.json({
        ok: true,
        email: validation.normalizedEmail,
        deliveryMode: 'email',
        expiresInSeconds: OTP_TTL_SECONDS,
      });
    }

    // 2. Fallback to Resend API if configured (for custom domain deployments)
    const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
    if (hasResend) {
      const delivery = await sendOtpEmailViaResend(
        validation.normalizedEmail,
        code,
      );
      if (!delivery.sent) {
        console.error('Resend OTP delivery error:', delivery.error);
        return NextResponse.json(
          {
            ok: false,
            error:
              'Could not send verification email right now. Please try again shortly.',
          },
          { status: 502 },
        );
      }

      return NextResponse.json({
        ok: true,
        email: validation.normalizedEmail,
        deliveryMode: 'email',
        expiresInSeconds: OTP_TTL_SECONDS,
      });
    }

    // 3. Demo / Local Dev mode (disabled whenever ENFORCE_STRICT_PROD=true)
    if (!canUseDemoOtp(process.env)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'Email verification service is not configured for production. Please contact the administrator.',
        },
        { status: 503 },
      );
    }

    return NextResponse.json({
      ok: true,
      email: validation.normalizedEmail,
      devOtp: code,
      deliveryMode: 'demo',
      expiresInSeconds: OTP_TTL_SECONDS,
    });
  } catch (error) {
    console.error('Error in POST /api/auth/send-otp:', error);
    return NextResponse.json(
      { ok: false, error: 'Failed to generate verification code.' },
      { status: 500 },
    );
  }
}
