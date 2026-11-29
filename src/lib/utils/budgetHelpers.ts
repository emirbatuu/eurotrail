import type { BudgetTier, RouteStop, StopCategory } from '@/lib/types/database';

export const STOP_CATEGORIES: readonly StopCategory[] = [
  'transport',
  'stay',
  'food',
  'activity',
] as const;

export interface CategoryBreakdownItem {
  category: StopCategory;
  total: number;
  percentage: number;
  count: number;
}

export interface CategoryBreakdown {
  transport: CategoryBreakdownItem;
  stay: CategoryBreakdownItem;
  food: CategoryBreakdownItem;
  activity: CategoryBreakdownItem;
  totalEur: number;
}

/**
 * Classifies a total trip budget in Euros into a EuroTrail BudgetTier.
 * - `< 100` -> `'under_100'`
 * - `<= 200` -> `'100_200'`
 * - `<= 350` -> `'200_350'`
 * - `> 350` -> `'350_plus'`
 */
export function calculateBudgetTier(totalEur: number): BudgetTier {
  const safeAmount = Number.isFinite(totalEur) ? Math.max(0, totalEur) : 0;
  if (safeAmount < 100) {
    return 'under_100';
  }
  if (safeAmount <= 200) {
    return '100_200';
  }
  if (safeAmount <= 350) {
    return '200_350';
  }
  return '350_plus';
}

/**
 * Sums the Euro cost across a list of stops, rounded to 2 decimal places.
 */
export function calculateTotalBudget(
  stops: ReadonlyArray<Pick<RouteStop, 'cost_eur'>>,
): number {
  const rawTotal = stops.reduce((sum, stop) => {
    const cost = Number.isFinite(stop.cost_eur) ? Math.max(0, stop.cost_eur) : 0;
    return sum + cost;
  }, 0);
  return Math.round(rawTotal * 100) / 100;
}

/**
 * Formats a numeric Euro amount consistently across server and client locales.
 */
export function formatEur(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safeAmount * 100) / 100;
  const isWhole = Number.isInteger(rounded);

  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rounded);
}

/**
 * Returns a human-readable label for a BudgetTier.
 */
export function getTierLabel(tier: BudgetTier): string {
  switch (tier) {
    case 'under_100':
      return 'Under €100';
    case '100_200':
      return '€100 – €200';
    case '200_350':
      return '€200 – €350';
    case '350_plus':
      return '€350+';
  }
}

/**
 * Computes Euro totals, stop counts, and rounded percentages for each StopCategory.
 */
export function getCategoryBreakdown(
  stops: ReadonlyArray<Pick<RouteStop, 'category' | 'cost_eur'>>,
): CategoryBreakdown {
  const totals: Record<StopCategory, number> = {
    transport: 0,
    stay: 0,
    food: 0,
    activity: 0,
  };

  const counts: Record<StopCategory, number> = {
    transport: 0,
    stay: 0,
    food: 0,
    activity: 0,
  };

  for (const stop of stops) {
    const cost = Number.isFinite(stop.cost_eur) ? Math.max(0, stop.cost_eur) : 0;
    totals[stop.category] += cost;
    counts[stop.category] += 1;
  }

  const totalEur =
    Math.round(
      (totals.transport + totals.stay + totals.food + totals.activity) * 100,
    ) / 100;

  const buildItem = (category: StopCategory): CategoryBreakdownItem => {
    const total = Math.round(totals[category] * 100) / 100;
    const percentage =
      totalEur > 0 ? Math.round((total / totalEur) * 100) : 0;
    return {
      category,
      total,
      percentage,
      count: counts[category],
    };
  };

  return {
    transport: buildItem('transport'),
    stay: buildItem('stay'),
    food: buildItem('food'),
    activity: buildItem('activity'),
    totalEur,
  };
}
