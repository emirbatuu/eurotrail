'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AtSign,
  BadgeCheck,
  BookmarkCheck,
  Calendar,
  Loader2,
  MapPin,
  Trash2,
  Users,
} from 'lucide-react';
import type { Profile, SavedTrip } from '@/lib/types/database';
import type { BuddyMatchSummary } from '@/app/api/trips/route';

export interface BuddyMatchBoxProps {
  routeId: string;
  durationDays: number;
  currentUser: Profile | null;
  initialMyTrip: SavedTrip | null;
  initialBuddies: BuddyMatchSummary[];
  className?: string;
}

function formatDateRange(start: string | null, end: string | null): string {
  if (!start && !end) return 'Flexible dates';
  const fmt = (iso: string) => {
    const d = new Date(`${iso}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  };
  if (start && end && start !== end) {
    return `${fmt(start)} – ${fmt(end)}`;
  }
  return fmt(start ?? end ?? '');
}

function addDaysIso(isoDate: string, daysToAdd: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  d.setUTCDate(d.getUTCDate() + Math.max(0, daysToAdd));
  return d.toISOString().slice(0, 10);
}

function instagramHref(handle: string): string {
  const clean = handle.trim().replace(/^@/, '');
  return `https://instagram.com/${encodeURIComponent(clean)}`;
}

export function BuddyMatchBox({
  routeId,
  durationDays,
  currentUser,
  initialMyTrip,
  initialBuddies,
  className = '',
}: BuddyMatchBoxProps) {
  const [myTrip, setMyTrip] = useState<SavedTrip | null>(initialMyTrip);
  const [buddies, setBuddies] = useState<BuddyMatchSummary[]>(initialBuddies);
  const [startDate, setStartDate] = useState<string>(
    initialMyTrip?.planned_start_date ?? '',
  );
  const [endDate, setEndDate] = useState<string>(
    initialMyTrip?.planned_end_date ?? '',
  );
  const [openToBuddy, setOpenToBuddy] = useState<boolean>(
    initialMyTrip?.open_to_buddy ?? true,
  );
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const overlappingCount = buddies.filter((b) => b.overlaps_dates).length;

  function handleStartDateChange(value: string) {
    setStartDate(value);
    if (value && (!endDate || endDate < value)) {
      setEndDate(addDaysIso(value, Math.max(1, durationDays) - 1));
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch('/api/trips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          route_id: routeId,
          planned_start_date: startDate || null,
          planned_end_date: endDate || null,
          open_to_buddy: openToBuddy,
        }),
      });

      const data = (await res.json()) as {
        trip?: SavedTrip;
        buddies?: BuddyMatchSummary[];
        error?: string;
      };

      if (!res.ok) {
        setErrorMessage(data.error ?? 'Could not save your trip plan.');
        return;
      }

      if (data.trip) setMyTrip(data.trip);
      if (Array.isArray(data.buddies)) setBuddies(data.buddies);
      setStatusMessage(
        openToBuddy
          ? 'Saved — verified students on overlapping dates can now see your plan.'
          : 'Saved privately to your passport.',
      );
    } catch {
      setErrorMessage('Network error while saving your trip.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    if (!myTrip) return;
    setRemoving(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/trips?id=${encodeURIComponent(myTrip.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        setErrorMessage('Could not remove saved trip.');
        return;
      }
      setMyTrip(null);
      setStartDate('');
      setEndDate('');
      setOpenToBuddy(true);
      setBuddies((prev) => prev.map((b) => ({ ...b, overlaps_dates: false })));
      setStatusMessage('Removed from your saved trips.');
    } catch {
      setErrorMessage('Network error while removing saved trip.');
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div
      className={`space-y-6 rounded-2xl border border-[#E5DEC9] bg-white p-5 sm:p-6 ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium tracking-[0.14em] text-[#C25934] uppercase">
            <Users className="h-3.5 w-3.5" />
            Travel Buddy Match
          </p>
          <h3 className="font-editorial mt-1 text-xl font-semibold text-[#1C1917]">
            Heading this way too?
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
            Pin your dates to see verified university students planning the same route.
          </p>
        </div>

        {myTrip && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E8F0EC] px-2.5 py-1 font-mono text-[11px] font-medium text-[#1B4D3E]">
            <BookmarkCheck className="h-3.5 w-3.5" />
            Saved
          </span>
        )}
      </div>

      {currentUser ? (
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <label className="block space-y-1">
              <span className="font-mono text-[11px] text-[#57534E] uppercase">
                Start date
              </span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1C1917] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-mono text-[11px] text-[#57534E] uppercase">
                End date
              </span>
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1C1917] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
              />
            </label>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2.5">
            <div>
              <p className="text-xs font-semibold text-[#1C1917]">
                Open to a travel buddy
              </p>
              <p className="text-[11px] text-[#78716C]">
                Share your university &amp; Instagram with matching dates
              </p>
            </div>
            <input
              type="checkbox"
              checked={openToBuddy}
              onChange={(e) => setOpenToBuddy(e.target.checked)}
              className="h-4 w-4 accent-[#1B4D3E]"
            />
          </label>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1B4D3E] px-4 py-2.5 text-sm font-medium text-[#FAF7F2] transition-colors hover:bg-[#143B2F] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {myTrip ? 'Update Trip Dates' : 'Save Route & Match'}
            </button>

            {myTrip && (
              <button
                type="button"
                onClick={handleRemove}
                disabled={removing}
                title="Remove saved trip"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#E5DEC9] text-[#78716C] transition-colors hover:border-[#C25934] hover:text-[#C25934]"
              >
                {removing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          {statusMessage && (
            <p className="rounded-xl border border-[#D4E3DC] bg-[#E8F0EC] px-3 py-2 text-xs text-[#1B4D3E]">
              {statusMessage}
            </p>
          )}
          {errorMessage && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errorMessage}
            </p>
          )}
        </form>
      ) : (
        <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] p-4">
          <p className="text-xs leading-relaxed text-[#57534E]">
            Sign in with your university email to save dates and connect with fellow students on
            this route.
          </p>
          <Link
            href={`/login?next=${encodeURIComponent(`/routes/${routeId}`)}`}
            className="mt-3 inline-flex w-full items-center justify-center rounded-full bg-[#1B4D3E] px-4 py-2 text-xs font-medium text-[#FAF7F2] transition-colors hover:bg-[#143B2F]"
          >
            Sign in with .edu email
          </Link>
        </div>
      )}

      {/* Matching Students List */}
      <div className="ticket-divider space-y-3 pt-5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[#57534E] uppercase">
            Students on this route ({buddies.length})
          </h4>
          {overlappingCount > 0 && (
            <span className="rounded-full bg-[#FBF0EB] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#C25934]">
              {overlappingCount} date match{overlappingCount > 1 ? 'es' : ''}
            </span>
          )}
        </div>

        {buddies.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#D8CFC0] bg-[#FAF7F2] px-4 py-5 text-center text-xs text-[#78716C]">
            No other students have listed open dates here yet—be the first to pin yours.
          </p>
        ) : (
          <ul className="space-y-3">
            {buddies.map((buddy) => (
              <li
                key={buddy.id}
                className={`rounded-xl border p-3.5 ${
                  buddy.overlaps_dates
                    ? 'border-[#E8C6B6] bg-[#FBF0EB]/65'
                    : 'border-[#EAE3D5] bg-[#FAF7F2]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-[#1C1917]">
                        {buddy.user.full_name}
                      </p>
                      {buddy.user.is_verified_student && (
                        <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#1B4D3E]" />
                      )}
                    </div>
                    <p className="truncate text-xs text-[#57534E]">
                      {buddy.user.home_university}
                    </p>
                  </div>

                  {buddy.overlaps_dates && (
                    <span className="shrink-0 rounded-full bg-[#C25934] px-2 py-0.5 font-mono text-[10px] font-medium text-white">
                      Overlapping!
                    </span>
                  )}
                </div>

                <div className="mt-2.5 space-y-1 text-xs text-[#57534E]">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#78716C]" />
                    Based in {buddy.user.host_city}, {buddy.user.host_country}
                  </p>
                  <p className="flex items-center gap-1.5 font-mono text-[11px]">
                    <Calendar className="h-3.5 w-3.5 text-[#78716C]" />
                    {formatDateRange(
                      buddy.planned_start_date,
                      buddy.planned_end_date,
                    )}
                  </p>
                </div>

                {buddy.user.instagram_handle && (
                  <a
                    href={instagramHref(buddy.user.instagram_handle)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#1B4D3E] hover:underline"
                  >
                    <AtSign className="h-3.5 w-3.5" />
                    {buddy.user.instagram_handle.replace(/^@/, '')}
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default BuddyMatchBox;
