import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  BadgeCheck,
  GitFork,
  Pencil,
  Share2,
  Ticket,
} from 'lucide-react';
import { getCurrentProfile } from '@/lib/auth/session';
import { getRouteById, getRouteCheckIns, getSavedTrips } from '@/lib/db/store';
import { formatEur, getTierLabel } from '@/lib/utils/budgetHelpers';
import { getRouteCoverMedia } from '@/lib/utils/routeMedia';
import {
  analyzeRouteStudentPerks,
  STUDENT_CARD_PERKS,
} from '@/lib/utils/studentCardHelpers';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import BudgetBar from '@/components/routes/BudgetBar';
import BuddyMatchBox from '@/components/routes/BuddyMatchBox';
import CheckInSection from '@/components/routes/CheckInSection';
import BudgetSimulator from '@/components/routes/BudgetSimulator';
import type { BuddyMatchSummary } from '@/app/api/trips/route';
import {
  ForkRouteButton,
  PrintPocketButton,
  RouteMapAndTimeline,
} from '@/app/routes/[id]/RouteDetailClient';

export const dynamic = 'force-dynamic';

interface RouteDetailPageProps {
  params: Promise<{ id: string }>;
}

function parseDateMs(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const ms = Date.parse(`${dateStr}T00:00:00Z`);
  return Number.isNaN(ms) ? null : ms;
}

function hasOverlap(
  startA: string | null,
  endA: string | null,
  startB: string | null,
  endB: string | null,
): boolean {
  const sA = parseDateMs(startA);
  const eA = parseDateMs(endA) ?? sA;
  const sB = parseDateMs(startB);
  const eB = parseDateMs(endB) ?? sB;
  if (sA === null || eA === null || sB === null || eB === null) return false;
  return sA <= eB && sB <= eA;
}

export default async function RouteDetailPage({
  params,
}: RouteDetailPageProps) {
  const { id } = await params;
  const [route, currentProfile] = await Promise.all([
    getRouteById(id),
    getCurrentProfile(),
  ]);

  if (!route) {
    notFound();
  }

  const [parentRoute, routeTrips, checkIns] = await Promise.all([
    route.forked_from_id
      ? getRouteById(route.forked_from_id)
      : Promise.resolve(null),
    getSavedTrips({ routeId: route.id }),
    getRouteCheckIns(route.id),
  ]);

  const myTripFull = currentProfile
    ? routeTrips.find((t) => t.user_id === currentProfile.id) ?? null
    : null;

  const initialMyTrip = myTripFull
    ? {
        id: myTripFull.id,
        user_id: myTripFull.user_id,
        route_id: myTripFull.route_id,
        planned_start_date: myTripFull.planned_start_date,
        planned_end_date: myTripFull.planned_end_date,
        open_to_buddy: myTripFull.open_to_buddy,
        created_at: myTripFull.created_at,
      }
    : null;

  const initialBuddies: BuddyMatchSummary[] = routeTrips
    .filter(
      (t) =>
        t.open_to_buddy &&
        t.user.is_verified_student &&
        t.user_id !== currentProfile?.id,
    )
    .map((t) => ({
      id: t.id,
      user_id: t.user_id,
      route_id: t.route_id,
      planned_start_date: t.planned_start_date,
      planned_end_date: t.planned_end_date,
      open_to_buddy: t.open_to_buddy,
      overlaps_dates: hasOverlap(
        initialMyTrip?.planned_start_date ?? null,
        initialMyTrip?.planned_end_date ?? null,
        t.planned_start_date,
        t.planned_end_date,
      ),
      user: {
        id: t.user.id,
        full_name: t.user.full_name,
        home_university: t.user.home_university,
        host_city: t.user.host_city,
        host_country: t.user.host_country,
        instagram_handle: t.user.instagram_handle,
        is_verified_student: t.user.is_verified_student,
      },
    }))
    .sort((a, b) => {
      if (a.overlaps_dates !== b.overlaps_dates) {
        return a.overlaps_dates ? -1 : 1;
      }
      return (a.planned_start_date ?? '9999-12-31').localeCompare(
        b.planned_start_date ?? '9999-12-31',
      );
    });

  const media = getRouteCoverMedia(route);
  const perkSummary = analyzeRouteStudentPerks(route.stops);
  const isOwner = currentProfile?.id === route.creator_id;
  const perDayAvg =
    route.duration_days > 0
      ? Math.round((route.total_budget_eur / route.duration_days) * 100) / 100
      : route.total_budget_eur;
  const hacksCount = route.stops.filter(
    (s) => s.student_hack && s.student_hack.trim().length > 0,
  ).length;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F2] text-[#1C1917]">
      <SiteHeader profile={currentProfile} active="route" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {/* Back Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#57534E] transition-colors hover:text-[#1B4D3E]"
          >
            <ArrowLeft className="h-4 w-4" />
            All itineraries
          </Link>

          <span className="font-mono text-[11px] tracking-[0.14em] text-[#78716C] uppercase">
            {media.locationStamp}
          </span>
        </div>

        {/* Editorial Dossier Hero */}
        <section className="mt-5 grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left: Cover Photo & Title */}
          <div className="space-y-6 lg:col-span-8">
            <figure className="overflow-hidden rounded-2xl border border-[#E5DEC9] bg-white p-2.5">
              <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-[#EAE3D5]">
                <img
                  src={media.src}
                  alt={media.alt}
                  className="h-full w-full object-cover"
                />
                <div className="absolute left-3.5 top-3.5 flex flex-wrap gap-1.5">
                  {route.countries.map((country) => (
                    <span
                      key={country}
                      className="rounded-full bg-[#FAF7F2]/92 px-3 py-1 font-mono text-[10px] font-medium tracking-wide text-[#1C1917] uppercase backdrop-blur-xs"
                    >
                      {country}
                    </span>
                  ))}
                </div>
              </div>
              <figcaption className="mt-2 flex items-center justify-between px-1 font-mono text-[11px] text-[#78716C]">
                <span className="truncate">{media.caption}</span>
                <span className="shrink-0">FROM {route.origin_city.toUpperCase()}</span>
              </figcaption>
            </figure>

            <div>
              {parentRoute && (
                <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#E5DEC9] bg-white px-3 py-1 text-xs text-[#57534E]">
                  <GitFork className="h-3.5 w-3.5 text-[#C25934]" />
                  Adapted from{' '}
                  <Link
                    href={`/routes/${parentRoute.id}`}
                    className="font-medium text-[#1B4D3E] hover:underline"
                  >
                    {parentRoute.title}
                  </Link>
                </p>
              )}

              <h1 className="font-editorial text-3xl font-semibold leading-tight tracking-tight text-[#1C1917] sm:text-4xl">
                {route.title}
              </h1>

              <p className="mt-3 text-base leading-relaxed text-[#57534E]">
                {route.description}
              </p>

              {/* Author Strip */}
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-[#E5DEC9] py-3.5 text-sm">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E8F0EC] font-mono text-xs font-semibold text-[#1B4D3E]">
                    {route.creator.full_name.charAt(0).toUpperCase()}
                  </span>
                  <span className="font-semibold text-[#1C1917]">
                    {route.creator.full_name}
                  </span>
                  {route.creator.is_verified_student && (
                    <BadgeCheck className="h-4 w-4 text-[#1B4D3E]" />
                  )}
                </div>
                <span className="text-[#57534E]">{route.creator.home_university}</span>
                <span className="font-mono text-xs text-[#78716C]">
                  {route.duration_days} {route.duration_days === 1 ? 'day' : 'days'} ·{' '}
                  {route.stops.length} stops · {hacksCount} student tips · {route.forks_count}{' '}
                  forks
                </span>
              </div>
              {/* Student Card Savings Callout */}
              {perkSummary.perks.length > 0 && (
                <div className="mt-5 rounded-2xl border border-[#E8C6B6] bg-[#FBF0EB] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wider text-[#8C3B24] uppercase">
                      <Ticket className="h-3.5 w-3.5" />
                      Cards &amp; Perks Used on This Route
                    </span>
                    {perkSummary.estimatedSavingsMax > 0 && (
                      <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-xs font-semibold text-[#1B4D3E]">
                        Est. {formatEur(perkSummary.estimatedSavingsMin)}–
                        {formatEur(perkSummary.estimatedSavingsMax)} saved
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {perkSummary.perks.map((perkId) => (
                      <span
                        key={perkId}
                        className="rounded-full border border-[#E8C6B6] bg-white px-3 py-1 text-xs font-medium text-[#5C2D1B]"
                        title={STUDENT_CARD_PERKS[perkId].description}
                      >
                        {STUDENT_CARD_PERKS[perkId].label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Paper Receipt Summary Card */}
          <aside className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-[0_14px_34px_-22px_rgba(28,25,23,0.22)] lg:col-span-4 lg:sticky lg:top-24">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] tracking-[0.16em] text-[#78716C] uppercase">
                  Total Receipt
                </p>
                <p className="mt-1 font-mono text-4xl font-semibold tracking-tight text-[#1C1917]">
                  {formatEur(route.total_budget_eur)}
                </p>
              </div>
              <span className="rounded-full border border-[#D4E3DC] bg-[#E8F0EC] px-3 py-1 font-mono text-xs font-medium text-[#1B4D3E]">
                {getTierLabel(route.tier)}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between font-mono text-xs text-[#57534E]">
              <span>Average per day</span>
              <span className="font-semibold text-[#1C1917]">{formatEur(perDayAvg)} / day</span>
            </div>

            <div className="ticket-divider my-5 pt-5">
              <p className="mb-2.5 font-mono text-[10px] tracking-[0.14em] text-[#78716C] uppercase">
                Cost Breakdown
              </p>
              <BudgetBar stops={route.stops} showLegend />
            </div>

            <div className="ticket-divider mt-5 flex flex-col gap-2.5 pt-5">
              <ForkRouteButton
                routeId={route.id}
                isAuthenticated={Boolean(currentProfile)}
                className="w-full"
              />

              <div className="no-print grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                <a
                  href={`/api/og?id=${encodeURIComponent(route.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#D8CFC0] bg-[#FAF7F2] px-4 py-2.5 text-sm font-medium text-[#1C1917] transition-colors hover:border-[#1B4D3E] hover:text-[#1B4D3E]"
                >
                  <Share2 className="h-4 w-4" />
                  Share Story Card
                </a>

                <PrintPocketButton className="w-full" />

                {isOwner && (
                  <Link
                    href={`/routes/${route.id}/edit`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#C25934]/40 bg-[#FBF0EB] px-4 py-2.5 text-sm font-medium text-[#9A3F1F] transition-colors hover:bg-[#F5E0D6]"
                  >
                    <Pencil className="h-4 w-4" />
                    Edit Itinerary
                  </Link>
                )}
              </div>
            </div>
          </aside>
        </section>

        {/* Main Content: Atlas Map + Day-by-Day Journal + Check-ins | Simulator + Buddy Match */}
        <section className="mt-12 grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-12 lg:col-span-8">
            <RouteMapAndTimeline stops={route.stops} />
            <CheckInSection
              routeId={route.id}
              loggedBudgetEur={route.total_budget_eur}
              currentUser={currentProfile}
              initialCheckIns={checkIns}
            />
          </div>

          <div className="space-y-6 lg:col-span-4 lg:sticky lg:top-24">
            <BudgetSimulator
              stops={route.stops}
              durationDays={route.duration_days}
              originCity={route.origin_city}
            />
            <BuddyMatchBox
              routeId={route.id}
              durationDays={route.duration_days}
              currentUser={currentProfile}
              initialMyTrip={initialMyTrip}
              initialBuddies={initialBuddies}
            />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
