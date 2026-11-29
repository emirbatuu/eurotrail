'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  AtSign,
  BadgeCheck,
  Calendar,
  Edit3,
  GitFork,
  Loader2,
  LogOut,
  MapPin,
  Plus,
  Save,
  Users,
} from 'lucide-react';
import type {
  Profile,
  RouteWithDetails,
  SavedTripWithDetails,
} from '@/lib/types/database';
import { formatEur, getTierLabel } from '@/lib/utils/budgetHelpers';
import { getRouteCoverMedia } from '@/lib/utils/routeMedia';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';

export interface ProfileClientProps {
  initialProfile: Profile;
  initialCreatedRoutes: RouteWithDetails[];
  initialSavedTrips: SavedTripWithDetails[];
}

export default function ProfileClient({
  initialProfile,
  initialCreatedRoutes,
  initialSavedTrips,
}: ProfileClientProps) {
  const router = useRouter();

  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [createdRoutes] = useState<RouteWithDetails[]>(initialCreatedRoutes);
  const [savedTrips] = useState<SavedTripWithDetails[]>(initialSavedTrips);

  const [fullName, setFullName] = useState(initialProfile.full_name);
  const [homeUniversity, setHomeUniversity] = useState(
    initialProfile.home_university,
  );
  const [hostCity, setHostCity] = useState(initialProfile.host_city);
  const [hostCountry, setHostCountry] = useState(initialProfile.host_country);
  const [instagramHandle, setInstagramHandle] = useState(
    initialProfile.instagram_handle ?? '',
  );

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const initials = useMemo(() => {
    if (!profile.full_name) return 'ET';
    return profile.full_name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }, [profile.full_name]);

  async function handleSaveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);
    setIsSaving(true);

    try {
      const response = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          home_university: homeUniversity,
          host_city: hostCity,
          host_country: hostCountry,
          instagram_handle: instagramHandle.trim() || null,
        }),
      });

      if (response.status === 401) {
        router.replace('/login?next=/profile');
        return;
      }

      const data = (await response.json()) as {
        ok?: boolean;
        profile?: Profile;
        error?: string;
      };

      if (!response.ok || !data.ok || !data.profile) {
        setSaveError(data.error ?? 'Could not save profile changes.');
        return;
      }

      setProfile(data.profile);
      setInstagramHandle(data.profile.instagram_handle ?? '');
      setSaveSuccess('Passport details updated.');
      router.refresh();
    } catch {
      setSaveError('Network error while saving profile.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F2] text-[#1C1917]">
      <SiteHeader profile={profile} active="profile" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-12">
        {/* Passport Header */}
        <section className="flex flex-col gap-5 border-b border-[#E5DEC9] pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#1B4D3E] font-editorial text-2xl font-semibold text-[#FAF7F2]">
              {initials}
            </div>
            <div>
              <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-[#C25934] uppercase">
                Verified Student Passport
              </p>
              <h1 className="font-editorial mt-0.5 flex items-center gap-2 text-2xl font-semibold text-[#1C1917] sm:text-3xl">
                {profile.full_name}
                {profile.is_verified_student && (
                  <BadgeCheck className="h-5 w-5 text-[#1B4D3E]" />
                )}
              </h1>
              <p className="font-mono text-xs text-[#78716C]">
                {profile.edu_email} · {profile.home_university}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/routes/new"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4D3E] px-4 py-2 text-sm font-medium text-[#FAF7F2] transition-colors hover:bg-[#143B2F]"
            >
              <Plus className="h-4 w-4" />
              Log a Trip
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D8CFC0] bg-white px-4 py-2 text-sm font-medium text-[#57534E] transition-colors hover:border-[#C25934] hover:text-[#C25934] disabled:opacity-60"
            >
              {isLoggingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
              Sign out
            </button>
          </div>
        </section>

        <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left: Editable Passport Form */}
          <section className="rounded-2xl border border-[#E5DEC9] bg-white p-6 lg:col-span-5">
            <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
              Student Details
            </h2>
            <p className="mt-1 text-xs text-[#57534E]">
              Shown alongside routes you publish and to verified students with overlapping dates.
            </p>

            <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
              <label className="block space-y-1">
                <span className="font-mono text-[11px] text-[#57534E] uppercase">
                  Full name
                </span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-mono text-[11px] text-[#57534E] uppercase">
                  Home university
                </span>
                <input
                  type="text"
                  required
                  value={homeUniversity}
                  onChange={(e) => setHomeUniversity(e.target.value)}
                  className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-mono text-[11px] text-[#57534E] uppercase">
                    Host city
                  </span>
                  <input
                    type="text"
                    required
                    value={hostCity}
                    onChange={(e) => setHostCity(e.target.value)}
                    className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-mono text-[11px] text-[#57534E] uppercase">
                    Host country
                  </span>
                  <input
                    type="text"
                    required
                    value={hostCountry}
                    onChange={(e) => setHostCountry(e.target.value)}
                    className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-mono text-[11px] text-[#57534E] uppercase">
                  Instagram handle (for travel buddies)
                </span>
                <div className="relative">
                  <AtSign className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
                  <input
                    type="text"
                    value={instagramHandle}
                    onChange={(e) => setInstagramHandle(e.target.value)}
                    placeholder="@your.handle"
                    className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] py-2.5 pl-10 pr-3.5 text-sm text-[#1C1917] placeholder:text-[#8C857B] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
                  />
                </div>
              </label>

              {saveSuccess && (
                <p className="rounded-xl border border-[#D4E3DC] bg-[#E8F0EC] px-3.5 py-2 text-xs text-[#1B4D3E]">
                  {saveSuccess}
                </p>
              )}
              {saveError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
                  {saveError}
                </p>
              )}

              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1B4D3E] px-5 py-2.5 text-sm font-medium text-[#FAF7F2] transition-colors hover:bg-[#143B2F] disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save changes
              </button>
            </form>
          </section>

          {/* Right: Created/Forked Routes & Saved Trips */}
          <div className="space-y-8 lg:col-span-7">
            <section>
              <div className="flex items-baseline justify-between border-b border-[#E5DEC9] pb-3">
                <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
                  Your Itineraries ({createdRoutes.length})
                </h2>
                <Link
                  href="/routes/new"
                  className="text-xs font-medium text-[#1B4D3E] hover:underline"
                >
                  + New route
                </Link>
              </div>

              {createdRoutes.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-[#D8CFC0] bg-white p-8 text-center text-sm text-[#78716C]">
                  You haven&apos;t logged or forked any routes yet.
                </div>
              ) : (
                <div className="mt-4 space-y-3.5">
                  {createdRoutes.map((route) => {
                    const media = getRouteCoverMedia(route);
                    return (
                      <div
                        key={route.id}
                        className="flex flex-col gap-4 rounded-2xl border border-[#E5DEC9] bg-white p-4 sm:flex-row sm:items-center"
                      >
                        <img
                          src={media.src}
                          alt={media.alt}
                          className="h-24 w-full shrink-0 rounded-xl object-cover sm:w-32"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#78716C]">
                            <span>{route.countries.join(', ')}</span>
                            <span>·</span>
                            <span>{route.duration_days}d</span>
                            <span>·</span>
                            <span className="font-semibold text-[#1B4D3E]">
                              {formatEur(route.total_budget_eur)} ({getTierLabel(route.tier)})
                            </span>
                            {route.forked_from_id && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF0EB] px-2 py-0.5 text-[10px] text-[#C25934]">
                                <GitFork className="h-3 w-3" />
                                Forked
                              </span>
                            )}
                          </div>
                          <Link
                            href={`/routes/${route.id}`}
                            className="font-editorial mt-1 block truncate text-lg font-semibold text-[#1C1917] hover:text-[#1B4D3E]"
                          >
                            {route.title}
                          </Link>
                          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                            <Link
                              href={`/routes/${route.id}`}
                              className="font-medium text-[#1B4D3E] hover:underline"
                            >
                              View itinerary
                            </Link>
                            <Link
                              href={`/routes/${route.id}/edit`}
                              className="inline-flex items-center gap-1 font-medium text-[#57534E] hover:text-[#1C1917]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </Link>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section>
              <div className="flex items-baseline justify-between border-b border-[#E5DEC9] pb-3">
                <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
                  Saved Trips &amp; Buddy Plans ({savedTrips.length})
                </h2>
                <Link
                  href="/explore"
                  className="text-xs font-medium text-[#1B4D3E] hover:underline"
                >
                  Browse more
                </Link>
              </div>

              {savedTrips.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-[#D8CFC0] bg-white p-8 text-center text-sm text-[#78716C]">
                  No saved trips yet. Open any itinerary to pin your travel dates.
                </div>
              ) : (
                <div className="mt-4 space-y-3.5">
                  {savedTrips.map((trip) => (
                    <Link
                      key={trip.id}
                      href={`/routes/${trip.route.id}`}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E5DEC9] bg-white p-4 transition-colors hover:border-[#1B4D3E] sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="font-editorial truncate text-base font-semibold text-[#1C1917]">
                          {trip.route.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#57534E]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-[#78716C]" />
                            {trip.route.origin_city}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                            <Calendar className="h-3.5 w-3.5 text-[#78716C]" />
                            {trip.planned_start_date ?? 'Flexible'}
                            {trip.planned_end_date ? ` → ${trip.planned_end_date}` : ''}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {trip.open_to_buddy && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF0EB] px-2.5 py-1 font-mono text-[10px] font-medium text-[#C25934]">
                            <Users className="h-3 w-3" />
                            Buddy Open
                          </span>
                        )}
                        <span className="rounded-lg bg-[#FAF7F2] px-2.5 py-1 font-mono text-xs font-semibold text-[#1C1917]">
                          {formatEur(trip.route.total_budget_eur)}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
