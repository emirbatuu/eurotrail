'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { LayoutGrid, Map as MapIcon, Plus, RotateCcw, Search, Ticket, X } from 'lucide-react';
import type {
  BudgetTier,
  Profile,
  RouteWithDetails,
} from '@/lib/types/database';
import {
  ALL_CARD_PERK_IDS,
  analyzeRouteStudentPerks,
  STUDENT_CARD_PERKS,
  type StudentCardPerk,
} from '@/lib/utils/studentCardHelpers';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { RouteCard } from '@/components/routes/RouteCard';
import { CompareDrawer } from '@/components/routes/CompareDrawer';
import { ExploreMap } from '@/components/map/ExploreMap';

export interface ExploreClientProps {
  initialRoutes: RouteWithDetails[];
  currentProfile: Profile | null;
}

type TierFilter = 'all' | BudgetTier;
type DurationFilter = 'all' | '1_2' | '3' | '4_plus';
type SortOption = 'newest' | 'cheapest' | 'most_forked' | 'shortest';
type ViewMode = 'list' | 'map';

const TIER_OPTIONS: Array<{ value: TierFilter; label: string }> = [
  { value: 'all', label: 'All budgets' },
  { value: 'under_100', label: 'Under €100' },
  { value: '100_200', label: '€100–€200' },
  { value: '200_350', label: '€200–€350' },
  { value: '350_plus', label: '€350+' },
];

const DURATION_OPTIONS: Array<{ value: DurationFilter; label: string }> = [
  { value: 'all', label: 'Any length' },
  { value: '1_2', label: '1–2 days' },
  { value: '3', label: '3 days' },
  { value: '4_plus', label: '4+ days' },
];

export function ExploreClient({
  initialRoutes,
  currentProfile,
}: ExploreClientProps) {
  const [selectedTier, setSelectedTier] = useState<TierFilter>('all');
  const [selectedCountry, setSelectedCountry] = useState<string>('all');
  const [selectedDuration, setSelectedDuration] =
    useState<DurationFilter>('all');
  const [selectedPerk, setSelectedPerk] = useState<StudentCardPerk | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const allCountries = useMemo(() => {
    const set = new Set<string>();
    for (const route of initialRoutes) {
      for (const country of route.countries) {
        set.add(country);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [initialRoutes]);

  const tierCounts = useMemo(() => {
    const counts: Record<TierFilter, number> = {
      all: initialRoutes.length,
      under_100: 0,
      '100_200': 0,
      '200_350': 0,
      '350_plus': 0,
    };
    for (const route of initialRoutes) {
      counts[route.tier] += 1;
    }
    return counts;
  }, [initialRoutes]);

  const filteredRoutes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const matched = initialRoutes.filter((route) => {
      if (selectedTier !== 'all' && route.tier !== selectedTier) {
        return false;
      }

      if (
        selectedCountry !== 'all' &&
        !route.countries.some(
          (c) => c.toLowerCase() === selectedCountry.toLowerCase(),
        )
      ) {
        return false;
      }

      if (selectedDuration === '1_2' && route.duration_days > 2) {
        return false;
      }
      if (selectedDuration === '3' && route.duration_days !== 3) {
        return false;
      }
      if (selectedDuration === '4_plus' && route.duration_days < 4) {
        return false;
      }

      if (selectedPerk !== 'all') {
        const perks = analyzeRouteStudentPerks(route.stops).perks;
        if (!perks.includes(selectedPerk)) {
          return false;
        }
      }

      if (query.length > 0) {
        const haystack = [
          route.title,
          route.description,
          route.origin_city,
          route.creator.full_name,
          route.creator.home_university,
          ...route.countries,
          ...route.stops.flatMap((s) => [
            s.place_name,
            s.city,
            s.student_hack ?? '',
          ]),
        ]
          .join(' ')
          .toLowerCase();

        if (!haystack.includes(query)) {
          return false;
        }
      }

      return true;
    });

    return [...matched].sort((a, b) => {
      switch (sortBy) {
        case 'cheapest':
          return a.total_budget_eur - b.total_budget_eur;
        case 'most_forked':
          return b.forks_count - a.forks_count;
        case 'shortest':
          return a.duration_days - b.duration_days;
        case 'newest':
        default:
          return (
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
      }
    });
  }, [
    initialRoutes,
    selectedTier,
    selectedCountry,
    selectedDuration,
    selectedPerk,
    searchQuery,
    sortBy,
  ]);

  const comparedRoutes = useMemo(
    () =>
      compareIds
        .map((id) => initialRoutes.find((r) => r.id === id))
        .filter((r): r is RouteWithDetails => Boolean(r)),
    [compareIds, initialRoutes],
  );

  const toggleCompare = (routeId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(routeId)) {
        return prev.filter((id) => id !== routeId);
      }
      if (prev.length >= 3) return prev;
      return [...prev, routeId];
    });
  };

  const hasActiveFilters =
    selectedTier !== 'all' ||
    selectedCountry !== 'all' ||
    selectedDuration !== 'all' ||
    selectedPerk !== 'all' ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setSelectedTier('all');
    setSelectedCountry('all');
    setSelectedDuration('all');
    setSelectedPerk('all');
    setSearchQuery('');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F2] text-[#1C1917]">
      <SiteHeader profile={currentProfile} active="explore" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 pb-24 sm:px-6 sm:py-14">
        {/* Editorial Page Header */}
        <div className="flex flex-col gap-4 border-b border-[#E5DEC9] pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] tracking-[0.16em] text-[#C25934] uppercase">
              Itinerary Index
            </p>
            <h1 className="font-editorial mt-1.5 text-3xl font-semibold tracking-tight text-[#1C1917] sm:text-4xl">
              Explore student routes
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#57534E]">
              Filter by budget, country, or student card perks—switch to the Europe atlas view or
              compare up to 3 routes side by side.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* List / Europe Map Switcher */}
            <div className="inline-flex rounded-full border border-[#D8CFC0] bg-white p-1">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[#1B4D3E] text-[#FAF7F2]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'map'
                    ? 'bg-[#1B4D3E] text-[#FAF7F2]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                Europe Map
              </button>
            </div>

            <Link
              href="/routes/new"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#1B4D3E] px-5 py-2.5 text-sm font-medium text-[#FAF7F2] transition-colors hover:bg-[#143B2F]"
            >
              <Plus className="h-4 w-4" />
              Log a Trip
            </Link>
          </div>
        </div>

        {/* Warm Tactile Filter Bar */}
        <section
          aria-label="Filter routes"
          className="mt-7 rounded-2xl border border-[#E5DEC9] bg-white p-4 sm:p-5"
        >
          <div className="grid gap-3 md:grid-cols-12">
            {/* Search */}
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search city, train, hostel, or student tip..."
                className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] py-2.5 pl-10 pr-9 text-sm text-[#1C1917] placeholder:text-[#8C857B] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917]"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Country */}
            <div className="md:col-span-3">
              <select
                value={selectedCountry}
                onChange={(e) => setSelectedCountry(e.target.value)}
                aria-label="Filter by country"
                className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
              >
                <option value="all">All countries ({allCountries.length})</option>
                {allCountries.map((country) => (
                  <option key={country} value={country}>
                    {country}
                  </option>
                ))}
              </select>
            </div>

            {/* Duration */}
            <div className="md:col-span-2">
              <select
                value={selectedDuration}
                onChange={(e) =>
                  setSelectedDuration(e.target.value as DurationFilter)
                }
                aria-label="Filter by duration"
                className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
              >
                {DURATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort */}
            <div className="md:col-span-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort routes"
                className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1B4D3E] focus:bg-white focus:outline-none"
              >
                <option value="newest">Newest</option>
                <option value="cheapest">Lowest €</option>
                <option value="most_forked">Most forked</option>
                <option value="shortest">Shortest</option>
              </select>
            </div>
          </div>

          {/* Budget Tier Chips + Student Card Perk Chips */}
          <div className="mt-4 flex flex-col gap-3 border-t border-[#F0EAE0] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {TIER_OPTIONS.map((opt) => {
                  const isSelected = selectedTier === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSelectedTier(opt.value)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        isSelected
                          ? 'bg-[#1B4D3E] text-[#FAF7F2]'
                          : 'border border-[#E5DEC9] bg-[#FAF7F2] text-[#57534E] hover:border-[#1B4D3E] hover:text-[#1C1917]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={`font-mono text-[10px] ${
                          isSelected ? 'text-[#FAF7F2]/80' : 'text-[#78716C]'
                        }`}
                      >
                        {tierCounts[opt.value]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 font-mono text-xs text-[#78716C]">
                <span>
                  {filteredRoutes.length} of {initialRoutes.length} routes
                </span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex cursor-pointer items-center gap-1 font-sans text-xs font-medium text-[#C25934] hover:underline"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Student Card Filter Row */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium tracking-wider text-[#78716C] uppercase">
                <Ticket className="h-3.5 w-3.5 text-[#C25934]" />
                Student cards:
              </span>
              <button
                type="button"
                onClick={() => setSelectedPerk('all')}
                className={`cursor-pointer rounded-full px-2.5 py-1 font-mono text-[11px] transition-colors ${
                  selectedPerk === 'all'
                    ? 'bg-[#8C3B24] text-[#FAF7F2]'
                    : 'border border-[#E5DEC9] bg-[#FAF7F2] text-[#57534E] hover:border-[#8C3B24]'
                }`}
              >
                Any
              </button>
              {ALL_CARD_PERK_IDS.map((perkId) => {
                const active = selectedPerk === perkId;
                return (
                  <button
                    key={perkId}
                    type="button"
                    onClick={() => setSelectedPerk(active ? 'all' : perkId)}
                    className={`cursor-pointer rounded-full px-2.5 py-1 font-mono text-[11px] transition-colors ${
                      active
                        ? 'bg-[#8C3B24] text-[#FAF7F2]'
                        : 'border border-[#E8C6B6] bg-[#FBF0EB] text-[#8C3B24] hover:bg-[#F5E0D6]'
                    }`}
                  >
                    {STUDENT_CARD_PERKS[perkId].shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Results: Europe Map OR Editorial Photo Grid */}
        {filteredRoutes.length > 0 ? (
          viewMode === 'map' ? (
            <div className="mt-7">
              <ExploreMap routes={filteredRoutes} />
            </div>
          ) : (
            <div className="mt-8 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
              {filteredRoutes.map((route) => (
                <RouteCard
                  key={route.id}
                  route={route}
                  isCompared={compareIds.includes(route.id)}
                  compareDisabled={compareIds.length >= 3}
                  onToggleCompare={toggleCompare}
                />
              ))}
            </div>
          )
        ) : (
          <div className="mt-10 rounded-2xl border border-dashed border-[#D8CFC0] bg-white px-6 py-14 text-center">
            <p className="font-editorial text-xl font-semibold text-[#1C1917]">
              No routes match those filters yet
            </p>
            <p className="mt-2 text-sm text-[#57534E]">
              Try broadening your budget tier, card perk, or country—or log this trip yourself.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={resetFilters}
                className="cursor-pointer rounded-full border border-[#D8CFC0] px-4 py-2 text-sm font-medium text-[#1C1917] hover:border-[#1B4D3E]"
              >
                Clear filters
              </button>
              <Link
                href="/routes/new"
                className="rounded-full bg-[#1B4D3E] px-4 py-2 text-sm font-medium text-[#FAF7F2] hover:bg-[#143B2F]"
              >
                Log a trip
              </Link>
            </div>
          </div>
        )}
      </main>

      <CompareDrawer
        routes={comparedRoutes}
        isOpen={compareOpen}
        onOpen={() => setCompareOpen(true)}
        onClose={() => setCompareOpen(false)}
        onRemove={(id) =>
          setCompareIds((prev) => {
            const next = prev.filter((item) => item !== id);
            if (next.length < 2) setCompareOpen(false);
            return next;
          })
        }
        onClear={() => {
          setCompareIds([]);
          setCompareOpen(false);
        }}
      />

      <SiteFooter />
    </div>
  );
}

export default ExploreClient;
