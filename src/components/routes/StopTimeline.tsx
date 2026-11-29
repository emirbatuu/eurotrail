'use client';

import {
  BedDouble,
  Compass,
  ExternalLink,
  Lightbulb,
  MapPin,
  Navigation,
  TrainFront,
  Utensils,
} from 'lucide-react';
import type { RouteStop, StopCategory } from '@/lib/types/database';
import { formatEur } from '@/lib/utils/budgetHelpers';
import {
  detectStopPerks,
  STUDENT_CARD_PERKS,
} from '@/lib/utils/studentCardHelpers';

export interface StopTimelineProps {
  stops: RouteStop[];
  selectedStopId?: string | null;
  onSelectStop?: (stop: RouteStop) => void;
  className?: string;
}

const CATEGORY_CONFIG: Record<
  StopCategory,
  {
    label: string;
    color: string;
    pillBg: string;
    pillText: string;
    Icon: typeof TrainFront;
  }
> = {
  transport: {
    label: 'Transport',
    color: '#2B5B84',
    pillBg: '#EBF2F7',
    pillText: '#1E4363',
    Icon: TrainFront,
  },
  stay: {
    label: 'Stay',
    color: '#6E4E7E',
    pillBg: '#F3EEF6',
    pillText: '#50375D',
    Icon: BedDouble,
  },
  food: {
    label: 'Food',
    color: '#C88A2E',
    pillBg: '#FBF3E4',
    pillText: '#8A5B14',
    Icon: Utensils,
  },
  activity: {
    label: 'Activity',
    color: '#1B4D3E',
    pillBg: '#E8F0EC',
    pillText: '#1B4D3E',
    Icon: Compass,
  },
};

interface NumberedStop {
  stop: RouteStop;
  globalNumber: number;
}

export function StopTimeline({
  stops,
  selectedStopId,
  onSelectStop,
  className = '',
}: StopTimelineProps) {
  const sortedStops = [...stops].sort((a, b) => {
    if (a.day_number !== b.day_number) {
      return a.day_number - b.day_number;
    }
    return a.order_index - b.order_index;
  });

  if (sortedStops.length === 0) {
    return (
      <div
        className={`rounded-2xl border border-dashed border-[#D8CFC0] bg-white p-8 text-center text-sm text-[#78716C] ${className}`}
      >
        No stops logged for this itinerary yet.
      </div>
    );
  }

  const dayMap = new Map<number, NumberedStop[]>();
  sortedStops.forEach((stop, index) => {
    const list = dayMap.get(stop.day_number) ?? [];
    list.push({ stop, globalNumber: index + 1 });
    dayMap.set(stop.day_number, list);
  });

  const sortedDays = Array.from(dayMap.entries()).sort(([a], [b]) => a - b);

  return (
    <div className={`space-y-9 ${className}`}>
      {sortedDays.map(([dayNumber, dayStops]) => {
        const dayTotal = dayStops.reduce(
          (sum, item) => sum + Math.max(0, item.stop.cost_eur),
          0,
        );
        const uniqueCities = Array.from(
          new Set(dayStops.map((item) => item.stop.city)),
        );

        return (
          <section key={dayNumber} className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5DEC9] pb-2.5">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#C25934] uppercase">
                  Day 0{dayNumber}
                </span>
                <span className="font-editorial text-lg font-semibold text-[#1C1917]">
                  {uniqueCities.join(' → ')}
                </span>
              </div>
              <span className="font-mono text-xs font-semibold text-[#57534E]">
                Day subtotal: <span className="text-[#1C1917]">{formatEur(dayTotal)}</span>
              </span>
            </div>

            <ol className="relative space-y-4 pl-5 before:absolute before:bottom-3 before:left-[13px] before:top-3 before:w-[1px] before:bg-[#DDD5C7]">
              {dayStops.map(({ stop, globalNumber }) => {
                const cfg = CATEGORY_CONFIG[stop.category];
                const CategoryIcon = cfg.Icon;
                const isSelected = selectedStopId === stop.id;

                return (
                  <li key={stop.id} className="relative pl-5">
                    <button
                      type="button"
                      onClick={() => onSelectStop?.(stop)}
                      style={{ backgroundColor: cfg.color }}
                      className={`absolute -left-5 top-4 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full font-mono text-xs font-semibold text-white ring-4 ring-[#FAF7F2] transition-transform ${
                        isSelected ? 'scale-110' : 'hover:scale-105'
                      }`}
                      aria-label={`Highlight stop ${globalNumber}: ${stop.place_name}`}
                    >
                      {globalNumber}
                    </button>

                    <div
                      onClick={() => onSelectStop?.(stop)}
                      className={`cursor-pointer rounded-2xl border bg-white p-4 sm:p-5 transition-all ${
                        isSelected
                          ? 'border-[#1B4D3E] shadow-[0_8px_24px_-12px_rgba(27,77,62,0.28)]'
                          : 'border-[#E5DEC9] hover:border-[#C8BFA8]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              style={{
                                backgroundColor: cfg.pillBg,
                                color: cfg.pillText,
                              }}
                              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                            >
                              <CategoryIcon className="h-3 w-3" />
                              {cfg.label}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs text-[#78716C]">
                              <MapPin className="h-3 w-3" />
                              {stop.city}
                            </span>
                          </div>

                          <h3 className="font-editorial text-lg font-semibold leading-snug text-[#1C1917]">
                            {stop.place_name}
                          </h3>
                        </div>

                        <span className="shrink-0 rounded-lg border border-[#E5DEC9] bg-[#FAF7F2] px-2.5 py-1 font-mono text-sm font-semibold text-[#1C1917]">
                          {stop.cost_eur === 0 ? 'Free' : formatEur(stop.cost_eur)}
                        </span>
                      </div>

                      {stop.notes && (
                        <p className="mt-2.5 text-sm leading-relaxed text-[#57534E]">
                          {stop.notes}
                        </p>
                      )}

                      {stop.student_hack && (
                        <div className="mt-3.5 rounded-xl border border-[#E8C6B6] bg-[#FBF0EB] px-3.5 py-2.5">
                          <div className="flex items-start gap-2.5">
                            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#C25934]" />
                            <div className="space-y-1.5">
                              <p className="text-xs leading-relaxed text-[#5C2D1B]">
                                <span className="font-semibold">Student tip: </span>
                                {stop.student_hack}
                              </p>
                              {detectStopPerks(stop).length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {detectStopPerks(stop).map((perkId) => (
                                    <span
                                      key={perkId}
                                      className="rounded-full bg-white/90 px-2 py-0.5 font-mono text-[10px] font-medium text-[#8C3B24]"
                                    >
                                      {STUDENT_CARD_PERKS[perkId].shortLabel}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Directions & Official Booking Links */}
                      <div className="no-print mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                        {Number.isFinite(stop.lat) && Number.isFinite(stop.lng) && (
                          <>
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${stop.lat},${stop.lng}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 font-medium text-[#57534E] transition-colors hover:text-[#1B4D3E]"
                            >
                              <Navigation className="h-3 w-3" />
                              Google Maps
                            </a>
                            <a
                              href={`https://maps.apple.com/?ll=${stop.lat},${stop.lng}&q=${encodeURIComponent(stop.place_name)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 font-medium text-[#57534E] transition-colors hover:text-[#1B4D3E]"
                            >
                              Apple Maps
                            </a>
                          </>
                        )}

                        {stop.affiliate_url && (
                          <a
                            href={stop.affiliate_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 font-medium text-[#1B4D3E] hover:underline"
                          >
                            Book / official fare
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

export default StopTimeline;
