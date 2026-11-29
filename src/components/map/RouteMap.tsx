'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo } from 'react';
import type { RouteStop, StopCategory } from '@/lib/types/database';
import { formatEur } from '@/lib/utils/budgetHelpers';

export interface RouteMapProps {
  stops: RouteStop[];
  height?: string;
  selectedStopId?: string | null;
  onSelectStop?: (stop: RouteStop) => void;
  className?: string;
}

const CATEGORY_META: Record<
  StopCategory,
  { label: string; color: string; bgClass: string }
> = {
  transport: { label: 'Transport', color: '#2B5B84', bgClass: 'bg-[#2B5B84]' },
  stay: { label: 'Stay', color: '#6E4E7E', bgClass: 'bg-[#6E4E7E]' },
  food: { label: 'Food', color: '#C88A2E', bgClass: 'bg-[#C88A2E]' },
  activity: { label: 'Activity', color: '#1B4D3E', bgClass: 'bg-[#1B4D3E]' },
};

const EUROPE_CENTER: [number, number] = [50.0, 14.0];

function sortStopsChronologically(stops: RouteStop[]): RouteStop[] {
  return [...stops]
    .filter(
      (s) =>
        Number.isFinite(s.lat) &&
        Number.isFinite(s.lng) &&
        s.lat >= -90 &&
        s.lat <= 90 &&
        s.lng >= -180 &&
        s.lng <= 180,
    )
    .sort((a, b) => {
      if (a.day_number !== b.day_number) {
        return a.day_number - b.day_number;
      }
      return a.order_index - b.order_index;
    });
}

function resolveHeightProps(height?: string): {
  heightClass: string;
  heightStyle?: React.CSSProperties;
} {
  if (!height) {
    return { heightClass: '', heightStyle: { height: '380px' } };
  }
  if (height.startsWith('h-') || height.includes(' ')) {
    return { heightClass: height };
  }
  return { heightClass: '', heightStyle: { height } };
}

const DynamicLeafletRouteMap = dynamic<RouteMapProps>(
  async () => {
    const [leafletMod, RL] = await Promise.all([
      import('leaflet'),
      import('react-leaflet'),
    ]);
    const L = leafletMod.default ?? leafletMod;
    const { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } = RL;

    function BoundsAndFocusController({
      stops,
      selectedStopId,
    }: {
      stops: RouteStop[];
      selectedStopId?: string | null;
    }) {
      const map = useMap();

      const coordsSignature = stops
        .map((s) => `${s.id}:${s.lat.toFixed(4)},${s.lng.toFixed(4)}`)
        .join('|');

      useEffect(() => {
        if (stops.length === 0) {
          map.setView(EUROPE_CENTER, 4, { animate: false });
          return;
        }
        if (stops.length === 1) {
          map.setView([stops[0].lat, stops[0].lng], 13, { animate: true });
          return;
        }
        const bounds = L.latLngBounds(
          stops.map((s) => [s.lat, s.lng] as [number, number]),
        );
        map.fitBounds(bounds, { padding: [46, 46], maxZoom: 14 });
      }, [map, coordsSignature, stops]);

      useEffect(() => {
        if (!selectedStopId) return;
        const target = stops.find((s) => s.id === selectedStopId);
        if (!target) return;
        map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 13), {
          duration: 0.55,
        });
      }, [map, selectedStopId, stops]);

      return null;
    }

    function createNumberedPinIcon(
      index: number,
      category: StopCategory,
      isSelected: boolean,
    ) {
      const color = CATEGORY_META[category]?.color ?? '#10b981';
      const size = isSelected ? 36 : 30;
      const ring = isSelected
        ? 'box-shadow: 0 0 0 4px rgba(16,185,129,0.35), 0 4px 12px rgba(15,23,42,0.45); transform: scale(1.06);'
        : 'box-shadow: 0 3px 10px rgba(15,23,42,0.38);';

      return L.divIcon({
        className: 'eurotrail-custom-pin',
        html: `<div style="
          width: ${size}px;
          height: ${size}px;
          border-radius: 9999px;
          background: ${color};
          border: 2.5px solid #ffffff;
          color: #ffffff;
          font-weight: 700;
          font-size: ${isSelected ? 13 : 12}px;
          font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
          display: flex;
          align-items: center;
          justify-content: center;
          line-height: 1;
          transition: transform 150ms ease;
          ${ring}
        ">${index}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -(size / 2) - 4],
      });
    }

    function InnerRouteMap({
      stops,
      height,
      selectedStopId,
      onSelectStop,
      className = '',
    }: RouteMapProps) {
      const sortedStops = useMemo(
        () => sortStopsChronologically(stops),
        [stops],
      );

      const polylinePositions = useMemo(
        () => sortedStops.map((s) => [s.lat, s.lng] as [number, number]),
        [sortedStops],
      );

      const { heightClass, heightStyle } = resolveHeightProps(height);

      return (
        <div
          className={`relative w-full overflow-hidden rounded-xl border border-[#E5DEC9] bg-[#EAE3D5] ${heightClass} ${className}`}
          style={heightStyle}
        >
          <MapContainer
            center={
              sortedStops.length > 0
                ? [sortedStops[0].lat, sortedStops[0].lng]
                : EUROPE_CENTER
            }
            zoom={sortedStops.length > 0 ? 6 : 4}
            scrollWheelZoom={true}
            className="h-full w-full z-0"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <BoundsAndFocusController
              stops={sortedStops}
              selectedStopId={selectedStopId}
            />

            {polylinePositions.length > 1 && (
              <Polyline
                positions={polylinePositions}
                pathOptions={{
                  color: '#1B4D3E',
                  weight: 3,
                  dashArray: '7 7',
                  opacity: 0.85,
                }}
              />
            )}

            {sortedStops.map((stop, idx) => {
              const isSelected = selectedStopId === stop.id;
              const meta = CATEGORY_META[stop.category];
              return (
                <Marker
                  key={stop.id}
                  position={[stop.lat, stop.lng]}
                  icon={createNumberedPinIcon(
                    idx + 1,
                    stop.category,
                    isSelected,
                  )}
                  zIndexOffset={isSelected ? 500 : idx * 10}
                  eventHandlers={{
                    click: () => onSelectStop?.(stop),
                  }}
                >
                  <Popup maxWidth={260} minWidth={200}>
                    <div className="space-y-1.5 text-slate-900">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          Day {stop.day_number} · Stop #{idx + 1}
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
                          style={{ backgroundColor: meta.color }}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <div className="font-semibold text-sm leading-snug text-slate-900">
                        {stop.place_name}
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span>{stop.city}</span>
                        <span className="font-bold text-emerald-700">
                          {formatEur(stop.cost_eur)}
                        </span>
                      </div>
                      {stop.student_hack && (
                        <div className="rounded-lg border border-[#E8C6B6] bg-[#FBF0EB] px-2.5 py-1.5 text-[11px] leading-snug text-[#5C2D1B]">
                          <span className="font-semibold">Student tip: </span>
                          {stop.student_hack}
                        </div>
                      )}
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>

          {/* Compact Category Legend */}
          <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-2.5 rounded-full border border-[#E5DEC9] bg-[#FAF7F2]/94 px-3 py-1.5 text-[11px] font-medium text-[#1C1917] shadow-xs backdrop-blur-xs">
            {(Object.keys(CATEGORY_META) as StopCategory[]).map((cat) => (
              <span key={cat} className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${CATEGORY_META[cat].bgClass}`}
                />
                {CATEGORY_META[cat].label}
              </span>
            ))}
          </div>

          {sortedStops.length === 0 && (
            <div className="pointer-events-none absolute inset-x-4 top-3 z-[400] flex justify-center">
              <span className="rounded-full border border-[#E5DEC9] bg-[#FAF7F2]/95 px-3 py-1 text-xs font-medium text-[#57534E] shadow-xs">
                Add stops with coordinates to preview your route path
              </span>
            </div>
          )}
        </div>
      );
    }

    return { default: InnerRouteMap };
  },
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[380px] w-full items-center justify-center rounded-xl border border-[#E5DEC9] bg-[#F2EDE4] font-mono text-xs text-[#78716C]">
        Loading interactive Europe atlas…
      </div>
    ),
  },
);

export function RouteMap(props: RouteMapProps) {
  return <DynamicLeafletRouteMap {...props} />;
}

export default RouteMap;
