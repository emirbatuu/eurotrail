import type { RouteStop } from '@/lib/types/database';

export type StudentCardPerk = 'isic' | 'esncard' | 'youth_26' | 'free_perks';

export interface StudentCardPerkMeta {
  id: StudentCardPerk;
  label: string;
  shortLabel: string;
  description: string;
}

export const STUDENT_CARD_PERKS: Record<StudentCardPerk, StudentCardPerkMeta> =
  {
    isic: {
      id: 'isic',
      label: 'ISIC / Student ID',
      shortLabel: 'ISIC',
      description: 'Museum, castle, rail & park discounts with student ID',
    },
    esncard: {
      id: 'esncard',
      label: 'ESNcard',
      shortLabel: 'ESNcard',
      description: 'Hostel & FlixBus Erasmus Student Network vouchers',
    },
    youth_26: {
      id: 'youth_26',
      label: 'Youth Under 26/29',
      shortLabel: 'Youth <26',
      description: 'Age-based rail, ferry & EU state museum youth fares',
    },
    free_perks: {
      id: 'free_perks',
      label: 'Free Meals / Free Days',
      shortLabel: 'Free Perks',
      description: 'Free hostel dinners, aperitivo buffets & free museum days',
    },
  };

export const ALL_CARD_PERK_IDS: readonly StudentCardPerk[] = [
  'isic',
  'esncard',
  'youth_26',
  'free_perks',
] as const;

export interface RoutePerkSummary {
  perks: StudentCardPerk[];
  estimatedSavingsMin: number;
  estimatedSavingsMax: number;
  tipCount: number;
}

const PERK_PATTERNS: Record<StudentCardPerk, RegExp> = {
  isic: /\b(isic|student id|student card|university id|legitymacja|student pass|student discount|student menu)\b/i,
  esncard: /\b(esncard|esn\b|flixbus voucher)\b/i,
  youth_26:
    /\b(under[\s-]?25|under[\s-]?26|under[\s-]?29|youth|18[\s–-]25|giovani|vorteilscard|viking club)\b/i,
  free_perks:
    /\b(free\s+(dinner|breakfast|aperitivo|entry|admission|walking|sauna|coffee|espresso|water|soup|pickles|100%)|100% free|milk bar|mensa|unicafe)\b/i,
};

export function detectStopPerks(
  stop: Pick<RouteStop, 'student_hack' | 'notes' | 'cost_eur'>,
): StudentCardPerk[] {
  const text = `${stop.student_hack ?? ''} ${stop.notes ?? ''}`.trim();
  const found: StudentCardPerk[] = [];

  for (const perk of ALL_CARD_PERK_IDS) {
    if (PERK_PATTERNS[perk].test(text)) {
      found.push(perk);
    }
  }

  if (stop.cost_eur === 0 && !found.includes('free_perks')) {
    found.push('free_perks');
  }

  return found;
}

export function analyzeRouteStudentPerks(
  stops: ReadonlyArray<Pick<RouteStop, 'student_hack' | 'notes' | 'cost_eur' | 'category'>>,
): RoutePerkSummary {
  const perkSet = new Set<StudentCardPerk>();
  let tipCount = 0;
  let savingsScore = 0;

  for (const stop of stops) {
    const hasTip = Boolean(stop.student_hack && stop.student_hack.trim().length > 0);
    if (hasTip) tipCount += 1;

    const stopPerks = detectStopPerks(stop);
    for (const perk of stopPerks) {
      perkSet.add(perk);
    }

    if (stopPerks.length > 0) {
      if (stop.category === 'transport') {
        savingsScore += Math.max(5, Math.round(stop.cost_eur * 0.35));
      } else if (stop.category === 'stay') {
        savingsScore += Math.max(4, Math.round(stop.cost_eur * 0.2));
      } else if (stop.category === 'activity') {
        savingsScore += stop.cost_eur === 0 ? 10 : Math.max(4, Math.round(stop.cost_eur * 0.5));
      } else {
        savingsScore += Math.max(3, Math.round(stop.cost_eur * 0.25));
      }
    }
  }

  const estimatedSavingsMin = Math.max(0, Math.round(savingsScore * 0.85));
  const estimatedSavingsMax = Math.max(
    estimatedSavingsMin,
    Math.round(savingsScore * 1.25),
  );

  return {
    perks: ALL_CARD_PERK_IDS.filter((p) => perkSet.has(p)),
    estimatedSavingsMin,
    estimatedSavingsMax,
    tipCount,
  };
}
