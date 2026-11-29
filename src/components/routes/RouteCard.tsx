import Link from 'next/link';
import { ArrowUpRight, BadgeCheck, Check, GitFork, Scale } from 'lucide-react';
import type { RouteWithDetails } from '@/lib/types/database';
import { formatEur, getTierLabel } from '@/lib/utils/budgetHelpers';
import { getRouteCoverMedia } from '@/lib/utils/routeMedia';
import {
  analyzeRouteStudentPerks,
  STUDENT_CARD_PERKS,
} from '@/lib/utils/studentCardHelpers';
import { BudgetBar } from '@/components/routes/BudgetBar';

export interface RouteCardProps {
  route: RouteWithDetails;
  className?: string;
  isCompared?: boolean;
  compareDisabled?: boolean;
  onToggleCompare?: (routeId: string) => void;
}

export function RouteCard({
  route,
  className = '',
  isCompared = false,
  compareDisabled = false,
  onToggleCompare,
}: RouteCardProps) {
  const media = getRouteCoverMedia(route);
  const perkSummary = analyzeRouteStudentPerks(route.stops);

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-16px_rgba(28,25,23,0.18)] ${
        isCompared
          ? 'border-[#8C3B24] ring-1 ring-[#8C3B24]/30'
          : 'border-[#E5DEC9] hover:border-[#C8BFA8]'
      } ${className}`.trim()}
    >
      {/* Editorial 35mm Cover Photograph */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EAE3D5]">
        <Link href={`/routes/${route.id}`} className="block h-full w-full">
          <img
            src={media.src}
            alt={media.alt}
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1C1917]/55 via-transparent to-[#1C1917]/15" />
        </Link>

        {/* Top-left country stamp */}
        <div className="pointer-events-none absolute left-3.5 top-3.5 flex flex-wrap gap-1.5">
          {route.countries.map((country) => (
            <span
              key={country}
              className="rounded-full bg-[#FAF7F2]/92 px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wide text-[#1C1917] uppercase backdrop-blur-xs"
            >
              {country}
            </span>
          ))}
        </div>

        {/* Top-right Compare button (shown when Explore enables comparison) */}
        {onToggleCompare && (
          <button
            type="button"
            disabled={compareDisabled && !isCompared}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleCompare(route.id);
            }}
            className={`absolute right-3.5 top-3.5 inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold backdrop-blur-xs transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              isCompared
                ? 'bg-[#8C3B24] text-[#FAF7F2]'
                : 'bg-[#FAF7F2]/90 text-[#1C1917] hover:bg-white'
            }`}
          >
            {isCompared ? (
              <>
                <Check className="h-3 w-3" />
                Comparing
              </>
            ) : (
              <>
                <Scale className="h-3 w-3" />
                Compare
              </>
            )}
          </button>
        )}

        {/* Bottom-left duration & stops */}
        <div className="pointer-events-none absolute bottom-3 left-3.5 font-mono text-[11px] tracking-wide text-[#FAF7F2]/95">
          {route.duration_days} {route.duration_days === 1 ? 'DAY' : 'DAYS'} ·{' '}
          {route.stops.length} STOPS
        </div>

        {/* Bottom-right paper ticket price tag */}
        <div className="pointer-events-none absolute bottom-3 right-3.5 rounded-lg bg-[#FAF7F2] px-2.5 py-1 shadow-xs">
          <span className="font-mono text-base font-semibold tracking-tight text-[#1C1917]">
            {formatEur(route.total_budget_eur)}
          </span>
        </div>
      </div>

      {/* Editorial Body */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#78716C]">
            <span>From {route.origin_city}</span>
            <span className="text-[#1B4D3E]">{getTierLabel(route.tier)}</span>
          </div>

          <Link href={`/routes/${route.id}`} className="mt-2 block focus:outline-none">
            <h3 className="font-editorial text-[20px] font-semibold leading-snug tracking-tight text-[#1C1917] transition-colors group-hover:text-[#1B4D3E]">
              {route.title}
            </h3>
          </Link>

          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#57534E]">
            {route.description}
          </p>

          {/* Student Card Perk Badges */}
          {perkSummary.perks.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {perkSummary.perks.map((perkId) => (
                <span
                  key={perkId}
                  className="rounded-full border border-[#E8C6B6] bg-[#FBF0EB] px-2 py-0.5 font-mono text-[10px] font-medium text-[#8C3B24]"
                >
                  {STUDENT_CARD_PERKS[perkId].shortLabel}
                </span>
              ))}
              {perkSummary.estimatedSavingsMax > 0 && (
                <span className="font-mono text-[10px] text-[#1B4D3E]">
                  Save ~{formatEur(perkSummary.estimatedSavingsMin)}–
                  {formatEur(perkSummary.estimatedSavingsMax)}
                </span>
              )}
            </div>
          )}

          <div className="mt-4">
            <BudgetBar stops={route.stops} compact showLegend />
          </div>
        </div>

        {/* Human Attribution Footer */}
        <div className="ticket-divider mt-5 flex items-center justify-between gap-3 pt-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
              <span className="truncate">{route.creator.full_name}</span>
              {route.creator.is_verified_student && (
                <BadgeCheck
                  className="h-3.5 w-3.5 shrink-0 text-[#1B4D3E]"
                  aria-label="Verified student"
                />
              )}
            </div>
            <p className="truncate text-[11px] text-[#78716C]">
              {route.creator.home_university} · {perkSummary.tipCount} tips
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="inline-flex items-center gap-1 font-mono text-xs text-[#78716C]">
              <GitFork className="h-3.5 w-3.5" />
              {route.forks_count}
            </span>
            <Link
              href={`/routes/${route.id}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E5DEC9] text-[#1C1917] transition-colors group-hover:border-[#1B4D3E] group-hover:bg-[#1B4D3E] group-hover:text-[#FAF7F2]"
              aria-label={`Open ${route.title}`}
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export default RouteCard;
