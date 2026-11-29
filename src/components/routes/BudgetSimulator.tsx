'use client';

import { useState } from 'react';
import { SlidersHorizontal, Users } from 'lucide-react';
import type { RouteStop } from '@/lib/types/database';
import {
  calculateBudgetTier,
  formatEur,
  getCategoryBreakdown,
  getTierLabel,
} from '@/lib/utils/budgetHelpers';

export interface BudgetSimulatorProps {
  stops: RouteStop[];
  durationDays: number;
  originCity: string;
}

type StyleMode = 'shoestring' | 'logged' | 'relaxed';

const STYLE_MULTIPLIERS: Record<
  StyleMode,
  { label: string; factor: number }
> = {
  shoestring: { label: 'Shoestring', factor: 0.86 },
  logged: { label: 'As logged', factor: 1.0 },
  relaxed: { label: 'Relaxed', factor: 1.2 },
};

export function BudgetSimulator({
  stops,
  durationDays,
  originCity,
}: BudgetSimulatorProps) {
  const [travelers, setTravelers] = useState<number>(1);
  const [style, setStyle] = useState<StyleMode>('logged');
  const [transferEur, setTransferEur] = useState<number>(0);

  const breakdown = getCategoryBreakdown(stops);
  const multiplier = STYLE_MULTIPLIERS[style].factor;

  // Traveling in a group of 2+ typically unlocks small shared room/group rail savings (~8-14% on stay & local transport)
  const stayGroupFactor = travelers === 1 ? 1 : travelers === 2 ? 0.92 : 0.86;
  const transportGroupFactor = travelers >= 3 ? 0.92 : 1;

  const perPersonCore =
    breakdown.transport.total * transportGroupFactor * multiplier +
    breakdown.stay.total * stayGroupFactor * multiplier +
    breakdown.food.total * multiplier +
    breakdown.activity.total * multiplier;

  const perPersonTotal = Math.round((perPersonCore + transferEur) * 100) / 100;
  const perPersonDaily =
    durationDays > 0
      ? Math.round((perPersonTotal / durationDays) * 10) / 10
      : perPersonTotal;
  const groupTotal = Math.round(perPersonTotal * travelers * 100) / 100;
  const estimatedTier = calculateBudgetTier(perPersonTotal);

  return (
    <div className="no-print rounded-2xl border border-[#E5DEC9] bg-white p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-[#C25934] uppercase">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Trip Estimator
          </p>
          <h3 className="font-editorial mt-0.5 text-lg font-semibold text-[#1C1917]">
            Adjust for your trip
          </h3>
        </div>
        <span className="rounded-full bg-[#FAF7F2] border border-[#E5DEC9] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#1B4D3E]">
          {getTierLabel(estimatedTier)}
        </span>
      </div>

      {/* Travelers */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-[#57534E]">
          <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase">
            <Users className="h-3 w-3" />
            Travelers
          </span>
          {travelers > 1 && (
            <span className="text-[11px] text-[#1B4D3E]">
              Shared room / group ticket discount applied
            </span>
          )}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {[1, 2, 3, 4].map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => setTravelers(count)}
              className={`cursor-pointer rounded-xl py-1.5 font-mono text-xs font-semibold transition-colors ${
                travelers === count
                  ? 'bg-[#1B4D3E] text-[#FAF7F2]'
                  : 'border border-[#E5DEC9] bg-[#FAF7F2] text-[#57534E] hover:border-[#1B4D3E]'
              }`}
            >
              {count} {count === 1 ? 'solo' : 'ppl'}
            </button>
          ))}
        </div>
      </div>

      {/* Pace / Style */}
      <div className="space-y-1.5">
        <span className="block font-mono text-[10px] text-[#57534E] uppercase">
          Spending style
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(STYLE_MULTIPLIERS) as StyleMode[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setStyle(key)}
              className={`cursor-pointer rounded-xl py-1.5 text-xs font-medium transition-colors ${
                style === key
                  ? 'bg-[#8C3B24] text-[#FAF7F2]'
                  : 'border border-[#E5DEC9] bg-[#FAF7F2] text-[#57534E] hover:border-[#8C3B24]'
              }`}
            >
              {STYLE_MULTIPLIERS[key].label}
            </button>
          ))}
        </div>
      </div>

      {/* Transfer to Origin City */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono text-[10px] text-[#57534E] uppercase">
            Getting to {originCity}
          </span>
          <span className="font-mono text-xs font-semibold text-[#1C1917]">
            +{formatEur(transferEur)}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={120}
          step={10}
          value={transferEur}
          onChange={(e) => setTransferEur(Number(e.target.value))}
          className="w-full accent-[#1B4D3E]"
        />
      </div>

      {/* Output Summary */}
      <div className="ticket-divider flex items-end justify-between pt-3.5">
        <div>
          <p className="font-mono text-[10px] text-[#78716C] uppercase">
            Est. per person
          </p>
          <p className="font-mono text-2xl font-semibold text-[#1B4D3E]">
            {formatEur(perPersonTotal)}
          </p>
          <p className="font-mono text-[10px] text-[#78716C]">
            {formatEur(perPersonDaily)} / day
          </p>
        </div>

        {travelers > 1 && (
          <div className="text-right">
            <p className="font-mono text-[10px] text-[#78716C] uppercase">
              Group ({travelers})
            </p>
            <p className="font-mono text-lg font-semibold text-[#1C1917]">
              {formatEur(groupTotal)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default BudgetSimulator;
