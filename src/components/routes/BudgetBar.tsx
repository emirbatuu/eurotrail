import type { RouteStop, StopCategory } from '@/lib/types/database';
import {
  formatEur,
  getCategoryBreakdown,
  STOP_CATEGORIES,
} from '@/lib/utils/budgetHelpers';

export interface BudgetBarProps {
  stops: RouteStop[];
  showLegend?: boolean;
  compact?: boolean;
  className?: string;
}

const CATEGORY_META: Record<
  StopCategory,
  { label: string; color: string }
> = {
  transport: { label: 'Transport', color: '#2B5B84' },
  stay: { label: 'Stay', color: '#6E4E7E' },
  food: { label: 'Food', color: '#C88A2E' },
  activity: { label: 'Activity', color: '#1B4D3E' },
};

export function BudgetBar({
  stops,
  showLegend = true,
  compact = false,
  className = '',
}: BudgetBarProps) {
  const breakdown = getCategoryBreakdown(stops);
  const { totalEur } = breakdown;

  return (
    <div className={`w-full ${className}`.trim()}>
      <div
        className={`flex w-full overflow-hidden rounded-full bg-[#EAE3D5] ${
          compact ? 'h-1.5 gap-[2px]' : 'h-2.5 gap-[2px]'
        }`}
        role="img"
        aria-label={`Budget breakdown totaling ${formatEur(totalEur)}`}
      >
        {totalEur > 0 ? (
          STOP_CATEGORIES.map((category) => {
            const item = breakdown[category];
            if (item.total <= 0) return null;
            const exactWidth = (item.total / totalEur) * 100;
            const meta = CATEGORY_META[category];

            return (
              <div
                key={category}
                style={{ width: `${exactWidth}%`, backgroundColor: meta.color }}
                className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
                title={`${meta.label}: ${formatEur(item.total)} (${item.percentage}%)`}
              />
            );
          })
        ) : (
          <div className="h-full w-full bg-[#D8CFC0]" />
        )}
      </div>

      {showLegend && (
        <div
          className={`grid grid-cols-2 sm:grid-cols-4 ${
            compact ? 'mt-2.5 gap-x-3 gap-y-1.5 text-[11px]' : 'mt-3.5 gap-2.5 text-xs'
          }`}
        >
          {STOP_CATEGORIES.map((category) => {
            const item = breakdown[category];
            const meta = CATEGORY_META[category];

            return (
              <div
                key={category}
                className={
                  compact
                    ? 'flex items-center justify-between gap-1.5 text-[#57534E]'
                    : 'flex items-center justify-between gap-2 rounded-lg border border-[#EAE3D5] bg-[#FAF7F2] px-2.5 py-1.5 text-[#57534E]'
                }
              >
                <span className="flex items-center gap-1.5 truncate">
                  <span
                    style={{ backgroundColor: meta.color }}
                    className={`inline-block shrink-0 rounded-full ${
                      compact ? 'h-1.5 w-1.5' : 'h-2 w-2'
                    }`}
                  />
                  <span className="truncate">{meta.label}</span>
                </span>
                <span className="shrink-0 font-mono font-medium text-[#1C1917]">
                  {formatEur(item.total)}
                  {!compact && (
                    <span className="ml-1 text-[10px] text-[#78716C]">
                      {item.percentage}%
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default BudgetBar;
