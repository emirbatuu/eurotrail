'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
} from 'lucide-react';
import type { Profile, RouteCheckInWithUser } from '@/lib/types/database';
import { formatEur } from '@/lib/utils/budgetHelpers';

export interface CheckInSectionProps {
  routeId: string;
  loggedBudgetEur: number;
  currentUser: Profile | null;
  initialCheckIns: RouteCheckInWithUser[];
}

function formatMonthLabel(ym: string): string {
  const [year, month] = ym.split('-');
  const d = new Date(Date.UTC(Number(year), Number(month) - 1, 1));
  if (Number.isNaN(d.getTime())) return ym;
  return d.toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function CheckInSection({
  routeId,
  loggedBudgetEur,
  currentUser,
  initialCheckIns,
}: CheckInSectionProps) {
  const [checkIns, setCheckIns] =
    useState<RouteCheckInWithUser[]>(initialCheckIns);
  const [formOpen, setFormOpen] = useState(false);
  const [visitedMonth, setVisitedMonth] = useState(
    new Date().toISOString().slice(0, 7),
  );
  const [priceAccurate, setPriceAccurate] = useState(true);
  const [actualTotal, setActualTotal] = useState(String(loggedBudgetEur));
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const verifiedCount = checkIns.filter((c) => c.price_still_accurate).length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(
        `/api/routes/${encodeURIComponent(routeId)}/checkins`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            visited_month: visitedMonth,
            price_still_accurate: priceAccurate,
            actual_total_eur: actualTotal.trim() ? Number(actualTotal) : null,
            note,
          }),
        },
      );

      const data = (await res.json()) as {
        checkIns?: RouteCheckInWithUser[];
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? 'Could not post your check-in.');
        return;
      }

      if (Array.isArray(data.checkIns)) {
        setCheckIns(data.checkIns);
      }
      setNote('');
      setFormOpen(false);
      setSuccess('Thanks! Your field check-in is now live for other students.');
    } catch {
      setError('Network error while posting check-in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-5 border-t border-[#E5DEC9] pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#C25934] uppercase">
            Receipt Verification · Field Check-ins
          </p>
          <h2 className="font-editorial mt-1 text-2xl font-semibold text-[#1C1917]">
            Did you take this route recently?
          </h2>
          <p className="mt-1 text-xs text-[#57534E]">
            {verifiedCount > 0
              ? `${verifiedCount} verified ${verifiedCount === 1 ? 'student confirmed' : 'students confirmed'} these Euro prices are still accurate.`
              : 'Be the first student to confirm whether these fares & hostel rates still hold.'}
          </p>
        </div>

        {currentUser ? (
          <button
            type="button"
            onClick={() => {
              setFormOpen((v) => !v);
              setError(null);
              setSuccess(null);
            }}
            className="no-print inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#1B4D3E] bg-white px-4 py-2 text-xs font-medium text-[#1B4D3E] transition-colors hover:bg-[#1B4D3E] hover:text-[#FAF7F2]"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            {formOpen ? 'Cancel' : 'Verify prices & add note'}
          </button>
        ) : (
          <Link
            href={`/login?next=${encodeURIComponent(`/routes/${routeId}`)}`}
            className="no-print inline-flex items-center gap-1.5 rounded-full border border-[#D8CFC0] bg-white px-4 py-2 text-xs font-medium text-[#1C1917] hover:border-[#1B4D3E]"
          >
            .edu Sign in to check in
          </Link>
        )}
      </div>

      {success && (
        <p className="rounded-xl border border-[#C7DBD1] bg-[#E8F0EC] px-4 py-2.5 text-xs text-[#1B4D3E]">
          {success}
        </p>
      )}

      {formOpen && currentUser && (
        <form
          onSubmit={handleSubmit}
          className="no-print space-y-4 rounded-2xl border border-[#E5DEC9] bg-white p-5"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className="font-mono text-[10px] text-[#57534E] uppercase">
                Month visited
              </span>
              <input
                type="month"
                value={visitedMonth}
                onChange={(e) => setVisitedMonth(e.target.value)}
                required
                className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1C1917] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-mono text-[10px] text-[#57534E] uppercase">
                Your actual total (€)
              </span>
              <input
                type="number"
                min="0"
                step="1"
                value={actualTotal}
                onChange={(e) => setActualTotal(e.target.value)}
                placeholder={String(loggedBudgetEur)}
                className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3 py-2 font-mono text-sm text-[#1C1917] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
              />
            </label>

            <div className="flex flex-col justify-end">
              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3 py-2.5 text-xs font-medium text-[#1C1917]">
                <span>Prices still accurate?</span>
                <input
                  type="checkbox"
                  checked={priceAccurate}
                  onChange={(e) => setPriceAccurate(e.target.checked)}
                  className="h-4 w-4 accent-[#1B4D3E]"
                />
              </label>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="font-mono text-[10px] text-[#57534E] uppercase">
              Short field update
            </span>
            <textarea
              rows={2}
              required
              minLength={6}
              maxLength={400}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Took this last weekend — student train fare still €17 and hostel breakfast was great."
              className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#8C857B] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
            />
          </label>

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#1B4D3E] px-5 py-2 text-xs font-medium text-[#FAF7F2] transition-colors hover:bg-[#143B2F] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Post Field Check-in
            </button>
          </div>
        </form>
      )}

      {checkIns.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8CFC0] bg-white px-5 py-8 text-center text-xs text-[#78716C]">
          No student check-ins on this route yet.
        </div>
      ) : (
        <ul className="space-y-3">
          {checkIns.map((item) => (
            <li
              key={item.id}
              className="rounded-2xl border border-[#E5DEC9] bg-white p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E8F0EC] font-mono text-xs font-semibold text-[#1B4D3E]">
                    {item.user.full_name.charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
                      <span>{item.user.full_name}</span>
                      {item.user.is_verified_student && (
                        <BadgeCheck className="h-3.5 w-3.5 text-[#1B4D3E]" />
                      )}
                      <span className="font-normal text-[#78716C]">
                        · {item.user.home_university}
                      </span>
                    </div>
                    <p className="font-mono text-[10px] text-[#78716C]">
                      Visited {formatMonthLabel(item.visited_month)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {item.actual_total_eur !== null && (
                    <span className="rounded-lg border border-[#E5DEC9] bg-[#FAF7F2] px-2 py-0.5 font-mono text-xs font-semibold text-[#1C1917]">
                      Spent {formatEur(item.actual_total_eur)}
                    </span>
                  )}
                  {item.price_still_accurate ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F0EC] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#1B4D3E]">
                      <CheckCircle2 className="h-3 w-3" />
                      Prices accurate
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF0EB] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#C25934]">
                      <AlertCircle className="h-3 w-3" />
                      Price shifted
                    </span>
                  )}
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#44403C]">
                {item.note}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default CheckInSection;
