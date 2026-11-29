'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { RouteWithDetails } from '@/lib/types/database';
import { formatEur, getTierLabel } from '@/lib/utils/budgetHelpers';
import { getRouteCoverMedia } from '@/lib/utils/routeMedia';

export interface ExploreMapProps {
  routes: RouteWithDetails[];
  className?: string;
}

const ROUTE_LINE_PALETTE = [
  '#8C3B24', // Warm Terracotta
  '#1B4D3E', // Forest Pine
  '#2B5B84', // Rail Slate Blue
  '#6E4E7E', // Hostel Plum
  '#C88A2E', // Bistro Ochre
];

const EUROPE_CENTER: [number, number] = [50.2, 14.5];

interface InnerExploreMapProps {
  routes: RouteWithDetails[];
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
}

const DynamicLeafletExploreMap = dynamic<InnerExploreMapProps>(
  async () => {
    const [leafletMod, RL] = await Promise.all([
      import('leaflet'),
      import('react-leaflet'),
    ]);
    const L = leafletMod.default ?? leafletMod;
    const { MapContainer, TileLayer, Marker, Polyline, useMap } = RL;

    function AutoBounds({ routes }: { routes: RouteWithDetails[] }) {
      const map = useMap();
      const sig = routes.map((r) => r.id).join(',');

      useEffect(() => {
        const coords: [number, number][] = [];
        for (const route of routes) {
          for (const stop of route.stops) {
            if (Number.isFinite(stop.lat) && Number.isFinite(stop.lng)) {
              coords.push([stop.lat, stop.lng]);
            }
          }
        }
        if (coords.length === 0) {
          map.setView(EUROPE_CENTER, 4, { animate: false });
          return;
        }
        const bounds = L.latLngBounds(coords);
        map.fitBounds(bounds, { padding: [44, 44], maxZoom: 7 });
      }, [map, sig, routes]);

      return null;
    }

    function createRouteBadgeIcon(
      priceText: string,
      color: string,
      selected: boolean,
    ) {
      return L.divIcon({
        className: 'eurotrail-explore-pin',
        html: `<div style="
          display:inline-flex;
          align-items:center;
          padding:${selected ? '5px 11px' : '4px 9px'};
          border-radius:999px;
          background:${selected ? '#1C1917' : color};
          color:#FAF7F2;
          font-family:monospace;
          font-size:${selected ? '12px' : '11px'};
          font-weight:700;
          white-space:nowrap;
          border:2px solid #FAF7F2;
          box-shadow:0 4px 14px rgba(28,25,23,0.32);
          transform:translate(-50%,-50%) ${selected ? 'scale(1.12)' : ''};
        ">${priceText}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
    }

    function InnerExploreMap({
      routes,
      selectedRouteId,
      onSelectRoute,
    }: InnerExploreMapProps) {
      return (
        <MapContainer
          center={EUROPE_CENTER}
          zoom={4}
          scrollWheelZoom
          className="h-full w-full z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <AutoBounds routes={routes} />

          {routes.map((route, idx) => {
            const color = ROUTE_LINE_PALETTE[idx % ROUTE_LINE_PALETTE.length];
            const isSelected = selectedRouteId === route.id;
            const sortedStops = [...route.stops]
              .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng))
              .sort((a, b) =>
                a.day_number !== b.day_number
                  ? a.day_number - b.day_number
                  : a.order_index - b.order_index,
              );

            if (sortedStops.length === 0) return null;

            const positions: [number, number][] = sortedStops.map((s) => [
              s.lat,
              s.lng,
            ]);
            const anchorStop = sortedStops[0];

            return (
              <div key={route.id}>
                {positions.length > 1 && (
                  <Polyline
                    positions={positions}
                    pathOptions={{
                      color: isSelected ? '#1C1917' : color,
                      weight: isSelected ? 5 : 3,
                      dashArray: isSelected ? undefined : '7 7',
                      opacity: selectedRouteId && !isSelected ? 0.35 : 0.9,
                    }}
                    eventHandlers={{
                      click: () => onSelectRoute(route.id),
                    }}
                  />
                )}
                <Marker
                  position={[anchorStop.lat, anchorStop.lng]}
                  icon={createRouteBadgeIcon(
                    `${route.origin_city} · ${formatEur(route.total_budget_eur)}`,
                    color,
                    isSelected,
                  )}
                  zIndexOffset={isSelected ? 600 : idx * 20}
                  eventHandlers={{
                    click: () => onSelectRoute(route.id),
                  }}
                />
              </div>
            );
          })}
        </MapContainer>
      );
    }

    return { default: InnerExploreMap };
  },
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[540px] w-full items-center justify-center rounded-2xl border border-[#E5DEC9] bg-[#F2EDE4] font-mono text-xs text-[#78716C]">
        Loading European itinerary atlas…
      </div>
    ),
  },
);

export function ExploreMap({ routes, className = '' }: ExploreMapProps) {
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(
    routes[0]?.id ?? null,
  );

  const selectedRoute =
    routes.find((r) => r.id === selectedRouteId) ?? null;
  const selectedMedia = selectedRoute
    ? getRouteCoverMedia(selectedRoute)
    : null;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-[#E5DEC9] bg-white p-2 ${className}`}
    >
      <div className="relative h-[540px] w-full overflow-hidden rounded-xl bg-[#EAE3D5]">
        <DynamicLeafletExploreMap
          routes={routes}
          selectedRouteId={selectedRouteId}
          onSelectRoute={(id) => setSelectedRouteId(id)}
        />

        {/* Quick Route Selector Strip (Top Left) */}
        <div className="pointer-events-auto absolute left-3 top-3 z-[400] hidden max-w-[75%] flex-wrap gap-1.5 sm:flex">
          {routes.map((route, idx) => {
            const color = ROUTE_LINE_PALETTE[idx % ROUTE_LINE_PALETTE.length];
            const active = selectedRouteId === route.id;
            return (
              <button
                key={route.id}
                type="button"
                onClick={() => setSelectedRouteId(route.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium shadow-xs backdrop-blur-xs transition-colors ${
                  active
                    ? 'border-[#1C1917] bg-[#1C1917] text-[#FAF7F2]'
                    : 'border-[#E5DEC9] bg-[#FAF7F2]/94 text-[#1C1917] hover:border-[#8C3B24]'
                }`}
              >
                <span
                  style={{ backgroundColor: active ? '#F4CF86' : color }}
                  className="h-2 w-2 rounded-full"
                />
                <span className="max-w-[140px] truncate">{route.origin_city}</span>
                <span className="font-mono opacity-80">
                  {formatEur(route.total_budget_eur)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Floating Paper Preview Card (Bottom) */}
        {selectedRoute && selectedMedia && (
          <div className="pointer-events-auto absolute bottom-3 left-3 right-3 z-[400] mx-auto max-w-xl rounded-2xl border border-[#E5DEC9] bg-[#FAF7F2]/96 p-3.5 shadow-[0_18px_40px_-14px_rgba(28,25,23,0.34)] backdrop-blur-md">
            <div className="flex items-center gap-3.5">
              <img
                src={selectedMedia.src}
                alt={selectedMedia.alt}
                className="h-20 w-24 shrink-0 rounded-xl object-cover sm:h-22 sm:w-28"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] tracking-wider text-[#78716C] uppercase">
                      {selectedRoute.countries.join(' · ')} ·{' '}
                      {selectedRoute.duration_days}d ·{' '}
                      {getTierLabel(selectedRoute.tier)}
                    </p>
                    <h3 className="font-editorial mt-0.5 truncate text-base font-semibold text-[#1C1917] sm:text-lg">
                      {selectedRoute.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedRouteId(null)}
                    className="rounded-full p-1 text-[#78716C] hover:bg-[#EAE3D5] hover:text-[#1C1917]"
                    aria-label="Close preview"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-3">
                  <span className="font-mono text-lg font-semibold text-[#1B4D3E]">
                    {formatEur(selectedRoute.total_budget_eur)}
                    <span className="ml-1.5 text-xs font-normal text-[#78716C]">
                      ({selectedRoute.stops.length} stops)
                    </span>
                  </span>

                  <Link
                    href={`/routes/${selectedRoute.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4D3E] px-3.5 py-1.5 text-xs font-medium text-[#FAF7F2] transition-colors hover:bg-[#143B2F]"
                  >
                    Open itinerary
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ExploreMap;
