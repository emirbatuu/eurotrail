'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { GitFork, Loader2, Printer } from 'lucide-react';
import RouteMap from '@/components/map/RouteMap';
import StopTimeline from '@/components/routes/StopTimeline';
import type { RouteStop } from '@/lib/types/database';

export function PrintPocketButton({ className = '' }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={`no-print inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border border-[#D8CFC0] bg-white px-4 py-2.5 text-sm font-medium text-[#1C1917] transition-colors hover:border-[#1B4D3E] hover:text-[#1B4D3E] ${className}`}
    >
      <Printer className="h-4 w-4" />
      Print / Pocket PDF
    </button>
  );
}

export interface ForkRouteButtonProps {
  routeId: string;
  isAuthenticated: boolean;
  className?: string;
}

export function ForkRouteButton({
  routeId,
  isAuthenticated,
  className = '',
}: ForkRouteButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFork() {
    if (!isAuthenticated) {
      router.push(`/login?next=${encodeURIComponent(`/routes/${routeId}`)}`);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/routes/${encodeURIComponent(routeId)}/fork`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        },
      );

      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/routes/${routeId}`)}`);
        return;
      }

      const data = (await res.json()) as {
        route?: { id: string };
        error?: string;
      };

      if (!res.ok || !data.route?.id) {
        setError(data.error ?? 'Could not fork this route.');
        return;
      }

      router.push(`/routes/${data.route.id}/edit`);
      router.refresh();
    } catch {
      setError('Network error while forking route.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={handleFork}
        disabled={loading}
        className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1B4D3E] px-5 py-2.5 text-sm font-medium text-[#FAF7F2] transition-colors hover:bg-[#143B2F] disabled:opacity-60 ${className}`}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <GitFork className="h-4 w-4" />
        )}
        {loading ? 'Copying itinerary...' : 'Fork & Customize'}
      </button>
      {error && (
        <span className="text-xs font-medium text-[#B91C1C]">{error}</span>
      )}
    </div>
  );
}

export interface RouteMapAndTimelineProps {
  stops: RouteStop[];
}

export function RouteMapAndTimeline({ stops }: RouteMapAndTimelineProps) {
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);

  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-editorial text-2xl font-semibold text-[#1C1917]">
            Route Atlas
          </h2>
          <p className="font-mono text-[11px] text-[#78716C]">
            Click any numbered pin or stop below to sync
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#E5DEC9] bg-white p-2">
          <div className="overflow-hidden rounded-xl">
            <RouteMap
              stops={stops}
              height="410px"
              selectedStopId={selectedStopId}
              onSelectStop={(stop) => setSelectedStopId(stop.id)}
            />
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-editorial text-2xl font-semibold text-[#1C1917]">
            Day-by-Day Field Notes
          </h2>
          <span className="font-mono text-xs text-[#78716C]">
            {stops.length} itemized {stops.length === 1 ? 'stop' : 'stops'}
          </span>
        </div>

        <StopTimeline
          stops={stops}
          selectedStopId={selectedStopId}
          onSelectStop={(stop) => setSelectedStopId(stop.id)}
        />
      </section>
    </div>
  );
}
