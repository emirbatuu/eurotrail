import Link from 'next/link';
import { ArrowRight, ArrowUpRight, BadgeCheck, GitFork, Quote } from 'lucide-react';
import { getCurrentProfile } from '@/lib/auth/session';
import { getRoutes } from '@/lib/db/store';
import { formatEur, getTierLabel } from '@/lib/utils/budgetHelpers';
import { getRouteCoverMedia, HERO_TRAIN_MEDIA } from '@/lib/utils/routeMedia';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { BudgetBar } from '@/components/routes/BudgetBar';
import { RouteCard } from '@/components/routes/RouteCard';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [routes, currentProfile] = await Promise.all([
    getRoutes(),
    getCurrentProfile(),
  ]);

  const leadRoute =
    routes.find((r) => r.id === 'route-poland-budget') ?? routes[0] ?? null;
  const featuredIds = [
    'route-budapest-danube',
    'route-portugal-rail',
    'route-slovenia-alpine',
    'route-andalusia-sun',
    'route-aegean-ferry',
    'route-grand-alpine-week',
  ];
  const featuredSet = new Set(featuredIds);
  const remainingRoutes = [
    ...featuredIds
      .map((id) => routes.find((r) => r.id === id))
      .filter((r): r is (typeof routes)[number] => Boolean(r)),
    ...routes.filter(
      (r) => r.id !== leadRoute?.id && !featuredSet.has(r.id),
    ),
  ].slice(0, 6);
  const leadMedia = leadRoute ? getRouteCoverMedia(leadRoute) : null;
  const leadHack = leadRoute?.stops.find((s) => s.student_hack)?.student_hack;

  const uniqueCountries = new Set(routes.flatMap((r) => r.countries)).size;
  const totalTips = routes.reduce(
    (sum, r) => sum + r.stops.filter((s) => Boolean(s.student_hack)).length,
    0,
  );
  const lowestBudget = routes.length
    ? Math.min(...routes.map((r) => r.total_budget_eur))
    : 94;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F2] text-[#1C1917]">
      <SiteHeader profile={currentProfile} active="home" />

      <main className="flex-1">
        {/* Editorial Hero */}
        <section className="border-b border-[#E5DEC9]">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-12 lg:py-20">
            <div className="lg:col-span-6">
              <p className="font-mono text-xs font-medium tracking-[0.16em] text-[#C25934] uppercase">
                Erasmus &amp; University Field Notes
              </p>

              <h1 className="font-editorial mt-4 text-4xl font-semibold leading-[1.08] tracking-tight text-[#1C1917] sm:text-5xl lg:text-[56px]">
                Real trips across Europe, down to the last euro.
              </h1>

              <p className="mt-5 max-w-lg text-base leading-relaxed text-[#57534E] sm:text-lg">
                Skip the sponsored travel blogs. Browse stop-by-stop itineraries written by
                verified university students—with exact train fares, hostel prices, milk-bar
                lunches, and ISIC tricks that actually work.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/explore"
                  className="inline-flex items-center gap-2 rounded-full bg-[#1B4D3E] px-6 py-3 text-sm font-medium text-[#FAF7F2] transition-colors hover:bg-[#143B2F]"
                >
                  Browse {routes.length} itineraries
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/routes/new"
                  className="inline-flex items-center gap-2 rounded-full border border-[#D8CFC0] bg-white px-6 py-3 text-sm font-medium text-[#1C1917] transition-colors hover:border-[#1B4D3E] hover:text-[#1B4D3E]"
                >
                  Log your own trip
                </Link>
              </div>

              {/* Quiet Editorial Ledger */}
              <div className="ticket-divider mt-10 grid grid-cols-3 gap-4 pt-6">
                <div>
                  <p className="font-mono text-xl font-semibold text-[#1C1917] sm:text-2xl">
                    {formatEur(lowestBudget)}
                  </p>
                  <p className="mt-0.5 text-xs text-[#78716C]">Cheapest 3-day trip</p>
                </div>
                <div>
                  <p className="font-mono text-xl font-semibold text-[#1C1917] sm:text-2xl">
                    {uniqueCountries}
                  </p>
                  <p className="mt-0.5 text-xs text-[#78716C]">Countries mapped</p>
                </div>
                <div>
                  <p className="font-mono text-xl font-semibold text-[#1C1917] sm:text-2xl">
                    {totalTips}
                  </p>
                  <p className="mt-0.5 text-xs text-[#78716C]">Verified student tips</p>
                </div>
              </div>
            </div>

            {/* Framed 35mm Film Photograph */}
            <div className="lg:col-span-6">
              <figure className="relative rounded-2xl border border-[#E5DEC9] bg-white p-3 shadow-[0_22px_50px_-24px_rgba(28,25,23,0.22)]">
                <div className="relative aspect-[16/11] overflow-hidden rounded-xl bg-[#EAE3D5]">
                  <img
                    src={HERO_TRAIN_MEDIA.src}
                    alt={HERO_TRAIN_MEDIA.alt}
                    className="h-full w-full object-cover"
                  />
                  {/* Tactile Rail Ticket Overlay */}
                  <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-center justify-between gap-3 rounded-xl border border-[#E5DEC9]/90 bg-[#FAF7F2]/94 px-3.5 py-2.5 backdrop-blur-xs">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] tracking-[0.12em] text-[#78716C] uppercase">
                        Prague → Vienna · RegioJet
                      </p>
                      <p className="truncate text-xs font-medium text-[#1C1917]">
                        50% off Czech leg with ISIC + free onboard espresso
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-[#1B4D3E] px-2.5 py-1 font-mono text-xs font-semibold text-[#FAF7F2]">
                      €17
                    </span>
                  </div>
                </div>
                <figcaption className="mt-2.5 flex items-center justify-between px-1 font-mono text-[11px] text-[#78716C]">
                  <span className="truncate">{HERO_TRAIN_MEDIA.caption}</span>
                  <span className="hidden shrink-0 sm:inline">35MM</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* Lead Story Feature + Route Grid */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="flex flex-col gap-3 border-b border-[#E5DEC9] pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[11px] tracking-[0.16em] text-[#78716C] uppercase">
                Curated Field Notes
              </p>
              <h2 className="font-editorial mt-1.5 text-3xl font-semibold tracking-tight text-[#1C1917]">
                Routes tested on a student budget
              </h2>
            </div>
            <Link
              href="/explore"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B4D3E] hover:underline"
            >
              Filter all itineraries
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Asymmetric Lead Editorial Card */}
          {leadRoute && leadMedia && (
            <article className="mt-8 grid overflow-hidden rounded-2xl border border-[#E5DEC9] bg-white lg:grid-cols-12">
              <Link
                href={`/routes/${leadRoute.id}`}
                className="group relative block aspect-[16/10] overflow-hidden bg-[#EAE3D5] lg:col-span-7 lg:aspect-auto lg:min-h-[380px]"
              >
                <img
                  src={leadMedia.src}
                  alt={leadMedia.alt}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <div className="absolute left-4 top-4 rounded-full bg-[#FAF7F2]/94 px-3 py-1 font-mono text-[11px] font-medium tracking-wide text-[#1C1917] uppercase">
                  Editor&apos;s Pick · {getTierLabel(leadRoute.tier)}
                </div>
              </Link>

              <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between font-mono text-xs text-[#78716C]">
                    <span>{leadMedia.locationStamp}</span>
                    <span>{leadRoute.duration_days} DAYS</span>
                  </div>

                  <Link href={`/routes/${leadRoute.id}`} className="mt-3 block group">
                    <h3 className="font-editorial text-2xl font-semibold leading-snug text-[#1C1917] transition-colors group-hover:text-[#1B4D3E] sm:text-3xl">
                      {leadRoute.title}
                    </h3>
                  </Link>

                  <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
                    {leadRoute.description}
                  </p>

                  {leadHack && (
                    <div className="mt-5 rounded-xl border border-[#E8C6B6] bg-[#FBF0EB] p-3.5">
                      <div className="flex items-start gap-2.5">
                        <Quote className="mt-0.5 h-4 w-4 shrink-0 text-[#C25934]" />
                        <p className="text-xs leading-relaxed text-[#5C2D1B]">
                          <span className="font-semibold">Student tip: </span>
                          {leadHack}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="mt-5">
                    <div className="mb-2 flex items-baseline justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[#78716C]">
                        Itemized Receipt Total
                      </span>
                      <span className="font-mono text-2xl font-semibold text-[#1C1917]">
                        {formatEur(leadRoute.total_budget_eur)}
                      </span>
                    </div>
                    <BudgetBar stops={leadRoute.stops} compact showLegend />
                  </div>
                </div>

                <div className="ticket-divider mt-6 flex items-center justify-between pt-4">
                  <div className="flex items-center gap-2 text-xs text-[#57534E]">
                    <span className="font-semibold text-[#1C1917]">
                      {leadRoute.creator.full_name}
                    </span>
                    <BadgeCheck className="h-3.5 w-3.5 text-[#1B4D3E]" />
                    <span className="hidden sm:inline">· {leadRoute.creator.home_university}</span>
                  </div>
                  <Link
                    href={`/routes/${leadRoute.id}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B4D3E] hover:underline"
                  >
                    Read itinerary
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </article>
          )}

          {/* Featured Seeded Routes in Clean 2-Column Editorial Grid */}
          <div className="mt-8 grid gap-7 md:grid-cols-2">
            {remainingRoutes.map((route) => (
              <RouteCard key={route.id} route={route} />
            ))}
          </div>

          {routes.length > remainingRoutes.length + 1 && (
            <div className="mt-10 flex justify-center">
              <Link
                href="/explore"
                className="inline-flex items-center gap-2 rounded-full border border-[#D8CFC0] bg-white px-6 py-3 text-sm font-medium text-[#1C1917] transition-colors hover:border-[#1B4D3E] hover:text-[#1B4D3E]"
              >
                Explore all {routes.length} European itineraries
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </section>

        {/* Quiet Editorial How-It-Works Strip */}
        <section className="border-t border-[#E5DEC9] bg-[#F2EDE4]/65">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="max-w-xl">
              <p className="font-mono text-[11px] tracking-[0.16em] text-[#C25934] uppercase">
                Built for real student budgets
              </p>
              <h2 className="font-editorial mt-2 text-3xl font-semibold tracking-tight text-[#1C1917]">
                No fluff, no affiliate traps—just what it actually cost.
              </h2>
            </div>

            <div className="mt-10 grid gap-8 md:grid-cols-3 md:gap-0 md:divide-x md:divide-[#D8CFC0]">
              <div className="md:pr-8">
                <span className="font-mono text-xs font-semibold text-[#C25934]">01 / RECEIPTS</span>
                <h3 className="font-editorial mt-2 text-xl font-semibold text-[#1C1917]">
                  Every stop adds up automatically
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                  No vague &ldquo;budget-friendly&rdquo; labels. Each train, hostel bed, milk bar,
                  and museum ticket is logged in Euros and summed into a clear breakdown.
                </p>
              </div>

              <div className="md:px-8">
                <span className="font-mono text-xs font-semibold text-[#C25934]">02 / FORK &amp; ADAPT</span>
                <h3 className="font-editorial mt-2 text-xl font-semibold text-[#1C1917]">
                  Clone a route and make it yours
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                  Found a 3-day Baltic loop you like? Hit{' '}
                  <span className="inline-flex items-center gap-1 font-medium text-[#1C1917]">
                    <GitFork className="h-3.5 w-3.5" /> Fork
                  </span>{' '}
                  to copy every coordinate and stop into your own account, swap hostels, or extend
                  by a day.
                </p>
              </div>

              <div className="md:pl-8">
                <span className="font-mono text-xs font-semibold text-[#C25934]">03 / .EDU BUDDIES</span>
                <h3 className="font-editorial mt-2 text-xl font-semibold text-[#1C1917]">
                  Travel with verified students
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                  Mark your planned dates on any route to see other verified university students
                  heading the same way—split a FlixBus ride or share a hostel table.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
