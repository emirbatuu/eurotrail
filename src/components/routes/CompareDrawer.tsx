'use client';

import Link from 'next/link';
import { ArrowUpRight, Scale, Trash2, X } from 'lucide-react';
import type { RouteWithDetails } from '@/lib/types/database';
import {
  formatEur,
  getCategoryBreakdown,
  getTierLabel,
} from '@/lib/utils/budgetHelpers';
import { getRouteCoverMedia } from '@/lib/utils/routeMedia';
import {
  analyzeRouteStudentPerks,
  STUDENT_CARD_PERKS,
} from '@/lib/utils/studentCardHelpers';

export interface CompareDrawerProps {
  routes: RouteWithDetails[];
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onRemove: (routeId: string) => void;
  onClear: () => void;
}

export function CompareDrawer({
  routes,
  isOpen,
  onOpen,
  onClose,
  onRemove,
  onClear,
}: CompareDrawerProps) {
  if (routes.length === 0) return null;

  const cheapestId = [...routes].sort(
    (a, b) => a.total_budget_eur - b.total_budget_eur,
  )[0]?.id;

  return (
    <>
      {/* Sticky Bottom Tray */}
      {!isOpen && (
        <div className="fixed inset-x-0 bottom-4 z-40 mx-auto max-w-3xl px-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D8CFC0] bg-[#1C1917] px-4 py-3 text-[#FAF7F2] shadow-[0_18px_40px_-14px_rgba(28,25,23,0.45)]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#F4CF86]">
                <Scale className="h-4 w-4" />
                Compare ({routes.length}/3)
              </span>
              {routes.map((route) => (
                <span
                  key={route.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs"
                >
                  <span className="max-w-[120px] truncate">{route.origin_city}</span>
                  <span className="font-mono text-[#F4CF86]">
                    {formatEur(route.total_budget_eur)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemove(route.id)}
                    className="text-white/70 hover:text-white"
                    aria-label={`Remove ${route.title} from compare`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClear}
                className="cursor-pointer rounded-full px-2.5 py-1.5 text-xs text-white/70 hover:text-white"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={onOpen}
                disabled={routes.length < 2}
                className="cursor-pointer rounded-full bg-[#C25934] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#A84927] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {routes.length < 2 ? 'Pick 1 more' : 'Compare Side by Side'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#1C1917]/55 p-3 backdrop-blur-xs sm:items-center sm:p-6"
          onClick={onClose}
        >
          <div
            className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-[#E5DEC9] bg-[#FAF7F2] p-5 shadow-2xl sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-[#E5DEC9] pb-4">
              <div>
                <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#C25934] uppercase">
                  Side-by-Side Receipt Comparison
                </p>
                <h2 className="font-editorial mt-0.5 text-2xl font-semibold text-[#1C1917]">
                  Which trip fits your weekend &amp; budget?
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClear}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#D8CFC0] bg-white px-3 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#C25934]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#D8CFC0] bg-white text-[#1C1917] hover:border-[#1B4D3E]"
                  aria-label="Close comparison"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div
              className={`mt-6 grid gap-5 ${
                routes.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
              }`}
            >
              {routes.map((route) => {
                const media = getRouteCoverMedia(route);
                const breakdown = getCategoryBreakdown(route.stops);
                const perks = analyzeRouteStudentPerks(route.stops);
                const perDay =
                  route.duration_days > 0
                    ? Math.round((route.total_budget_eur / route.duration_days) * 10) / 10
                    : route.total_budget_eur;
                const isLowest = route.id === cheapestId && routes.length > 1;
                const topTip = route.stops.find((s) => s.student_hack)?.student_hack;

                return (
                  <div
                    key={route.id}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-4 ${
                      isLowest ? 'border-[#1B4D3E] ring-1 ring-[#1B4D3E]/25' : 'border-[#E5DEC9]'
                    }`}
                  >
                    <div>
                      <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-[#EAE3D5]">
                        <img
                          src={media.src}
                          alt={media.alt}
                          className="h-full w-full object-cover"
                        />
                        {isLowest && (
                          <span className="absolute left-2.5 top-2.5 rounded-full bg-[#1B4D3E] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#FAF7F2]">
                            LOWEST BUDGET
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemove(route.id)}
                          className="absolute right-2.5 top-2.5 rounded-full bg-[#FAF7F2]/90 p-1 text-[#1C1917] hover:bg-white"
                          aria-label={`Remove ${route.title}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <h3 className="font-editorial mt-3.5 text-lg font-semibold leading-snug text-[#1C1917]">
                        {route.title}
                      </h3>
                      <p className="mt-1 font-mono text-[11px] text-[#78716C]">
                        {route.countries.join(', ')} · {route.duration_days} days
                      </p>

                      {/* Key Numbers */}
                      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-[#EAE3D5] bg-[#FAF7F2] p-3">
                        <div>
                          <p className="font-mono text-[10px] text-[#78716C] uppercase">
                            Total
                          </p>
                          <p className="font-mono text-xl font-semibold text-[#1B4D3E]">
                            {formatEur(route.total_budget_eur)}
                          </p>
                        </div>
                        <div>
                          <p className="font-mono text-[10px] text-[#78716C] uppercase">
                            Per day
                          </p>
                          <p className="font-mono text-xl font-semibold text-[#1C1917]">
                            {formatEur(perDay)}
                          </p>
                        </div>
                      </div>

                      {/* Category Breakdown Rows */}
                      <dl className="mt-4 space-y-1.5 text-xs">
                        {(
                          [
                            ['Transport', breakdown.transport, '#2B5B84'],
                            ['Stay', breakdown.stay, '#6E4E7E'],
                            ['Food', breakdown.food, '#C88A2E'],
                            ['Activity', breakdown.activity, '#1B4D3E'],
                          ] as const
                        ).map(([label, item, color]) => (
                          <div
                            key={label}
                            className="flex items-center justify-between border-b border-[#F2EDE4] py-1"
                          >
                            <dt className="flex items-center gap-1.5 text-[#57534E]">
                              <span
                                style={{ backgroundColor: color }}
                                className="h-2 w-2 rounded-full"
                              />
                              {label}
                            </dt>
                            <dd className="font-mono font-medium text-[#1C1917]">
                              {formatEur(item.total)}{' '}
                              <span className="text-[10px] text-[#78716C]">
                                ({item.percentage}%)
                              </span>
                            </dd>
                          </div>
                        ))}
                      </dl>

                      {/* Student Card Perks */}
                      <div className="mt-4 space-y-1.5">
                        <p className="font-mono text-[10px] text-[#78716C] uppercase">
                          Student Perks ({getTierLabel(route.tier)})
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {perks.perks.map((perkId) => (
                            <span
                              key={perkId}
                              className="rounded-full border border-[#E8C6B6] bg-[#FBF0EB] px-2 py-0.5 font-mono text-[10px] font-medium text-[#8C3B24]"
                            >
                              {STUDENT_CARD_PERKS[perkId].shortLabel}
                            </span>
                          ))}
                        </div>
                        {perks.estimatedSavingsMax > 0 && (
                          <p className="text-[11px] font-medium text-[#1B4D3E]">
                            Est. {formatEur(perks.estimatedSavingsMin)}–
                            {formatEur(perks.estimatedSavingsMax)} saved with student perks
                          </p>
                        )}
                      </div>

                      {topTip && (
                        <p className="mt-3 line-clamp-2 rounded-lg bg-[#FAF7F2] p-2.5 text-[11px] leading-relaxed text-[#57534E]">
                          <span className="font-semibold text-[#C25934]">Top tip: </span>
                          {topTip}
                        </p>
                      )}
                    </div>

                    <Link
                      href={`/routes/${route.id}`}
                      onClick={onClose}
                      className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#1B4D3E] px-4 py-2 text-xs font-medium text-[#FAF7F2] transition-colors hover:bg-[#143B2F]"
                    >
                      Open itinerary
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default CompareDrawer;
