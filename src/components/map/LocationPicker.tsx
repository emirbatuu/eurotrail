'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { Loader2, MapPin, Search } from 'lucide-react';

export interface SelectedLocation {
  lat: number;
  lng: number;
  placeName?: string;
  city?: string;
}

export interface LocationPickerProps {
  lat?: number | null;
  lng?: number | null;
  onSelect: (location: SelectedLocation) => void;
  height?: string;
  className?: string;
}

interface NominatimAddress {
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  state?: string;
  country?: string;
}

interface NominatimResult {
  place_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  address?: NominatimAddress;
}

interface PickerMapInnerProps {
  lat?: number | null;
  lng?: number | null;
  height?: string;
  onMapClick: (lat: number, lng: number) => void;
}

const DEFAULT_EUROPE_CENTER: [number, number] = [50.08, 14.43];

function resolveHeightProps(height?: string): {
  heightClass: string;
  heightStyle?: React.CSSProperties;
} {
  if (!height) {
    return { heightClass: '', heightStyle: { height: '240px' } };
  }
  if (height.startsWith('h-') || height.includes(' ')) {
    return { heightClass: height };
  }
  return { heightClass: '', heightStyle: { height } };
}

const DynamicPickerMap = dynamic<PickerMapInnerProps>(
  async () => {
    const [leafletMod, RL] = await Promise.all([
      import('leaflet'),
      import('react-leaflet'),
    ]);
    const L = leafletMod.default ?? leafletMod;
    const { MapContainer, TileLayer, Marker, useMap, useMapEvents } = RL;

    const pinIcon = L.divIcon({
      className: 'eurotrail-picker-pin',
      html: `<div style="
        width: 28px;
        height: 28px;
        border-radius: 9999px;
        background: #10b981;
        border: 3px solid #ffffff;
        box-shadow: 0 0 0 4px rgba(16,185,129,0.28), 0 4px 12px rgba(15,23,42,0.4);
        display: flex;
        align-items: center;
        justify-content: center;
      "><div style="width: 8px; height: 8px; border-radius: 9999px; background: #ffffff;"></div></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    function MapClickAndPanHandler({
      lat,
      lng,
      onMapClick,
    }: {
      lat?: number | null;
      lng?: number | null;
      onMapClick: (lat: number, lng: number) => void;
    }) {
      const map = useMap();

      useMapEvents({
        click(event) {
          const roundedLat = Number(event.latlng.lat.toFixed(5));
          const roundedLng = Number(event.latlng.lng.toFixed(5));
          onMapClick(roundedLat, roundedLng);
        },
      });

      useEffect(() => {
        if (
          typeof lat === 'number' &&
          typeof lng === 'number' &&
          Number.isFinite(lat) &&
          Number.isFinite(lng)
        ) {
          const nextZoom = Math.max(map.getZoom(), 12);
          map.flyTo([lat, lng], nextZoom, { duration: 0.45 });
        }
      }, [map, lat, lng]);

      return null;
    }

    function PickerMapInner({
      lat,
      lng,
      height,
      onMapClick,
    }: PickerMapInnerProps) {
      const hasCoords =
        typeof lat === 'number' &&
        typeof lng === 'number' &&
        Number.isFinite(lat) &&
        Number.isFinite(lng);

      const { heightClass, heightStyle } = resolveHeightProps(height);

      return (
        <div
          className={`relative w-full overflow-hidden rounded-xl border border-[#E5DEC9] bg-[#F2EDE4]   ${heightClass}`}
          style={heightStyle}
        >
          <MapContainer
            center={hasCoords ? [lat, lng] : DEFAULT_EUROPE_CENTER}
            zoom={hasCoords ? 12 : 4}
            scrollWheelZoom={true}
            className="h-full w-full z-0 cursor-crosshair"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapClickAndPanHandler
              lat={lat}
              lng={lng}
              onMapClick={onMapClick}
            />
            {hasCoords && <Marker position={[lat, lng]} icon={pinIcon} />}
          </MapContainer>
        </div>
      );
    }

    return { default: PickerMapInner };
  },
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[240px] w-full items-center justify-center rounded-xl border border-[#E5DEC9] bg-[#F2EDE4] text-xs font-medium text-[#78716C]   ">
        Loading map picker…
      </div>
    ),
  },
);

export function LocationPicker({
  lat,
  lng,
  onSelect,
  height = '240px',
  className = '',
}: LocationPickerProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  async function handleSearch() {
    const trimmed = query.trim();
    if (!trimmed) return;

    setIsSearching(true);
    setSearchError(null);
    setHasSearched(true);

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&q=${encodeURIComponent(trimmed)}`;
      const response = await fetch(url, {
        headers: {
          Accept: 'application/json',
        },
      });
      if (!response.ok) {
        throw new Error(`Search failed (${response.status})`);
      }
      const data = (await response.json()) as NominatimResult[];
      setResults(Array.isArray(data) ? data : []);
    } catch {
      setSearchError(
        'Place search is unavailable right now — click directly on the map below to pin coordinates.',
      );
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  }

  function handleSelectResult(result: NominatimResult) {
    const parsedLat = Number(Number.parseFloat(result.lat).toFixed(5));
    const parsedLng = Number(Number.parseFloat(result.lon).toFixed(5));
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) return;

    const placeName =
      result.name?.trim() || result.display_name.split(',')[0]?.trim() || '';
    const city =
      result.address?.city ||
      result.address?.town ||
      result.address?.village ||
      result.address?.municipality ||
      result.address?.county ||
      '';

    onSelect({
      lat: parsedLat,
      lng: parsedLng,
      placeName: placeName || undefined,
      city: city || undefined,
    });
    setResults([]);
    setHasSearched(false);
  }

  const hasCoords =
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng);

  return (
    <div className={`space-y-2.5 ${className}`}>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSearch();
              }
            }}
            placeholder="Search a hostel, station, café or city (OpenStreetMap)…"
            className="w-full rounded-xl border border-[#D8CFC0] bg-white py-2 pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-slate-400 focus:border-[#1B4D3E] focus:outline-none focus:ring-2 focus:ring-emerald-500/20   "
          />
        </div>
        <button
          type="button"
          onClick={() => void handleSearch()}
          disabled={isSearching || !query.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4D3E] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50  :bg-[#1B4D3E]"
        >
          {isSearching ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Search className="h-4 w-4" />
          )}
          Find
        </button>
      </div>

      {searchError && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800   ">
          {searchError}
        </p>
      )}

      {results.length > 0 && (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-[#E5DEC9] bg-white shadow-sm   ">
          {results.map((item) => (
            <li key={item.place_id}>
              <button
                type="button"
                onClick={() => handleSelectResult(item)}
                className="flex w-full items-start gap-2.5 px-3 py-2 text-left text-xs transition hover:bg-[#E8F0EC] :bg-emerald-950/40"
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B4D3E] " />
                <span className="line-clamp-2 text-[#44403C] ">
                  {item.display_name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {hasSearched && !isSearching && !searchError && results.length === 0 && (
        <p className="text-xs text-[#78716C] ">
          No places matched &ldquo;{query}&rdquo;. Try a city name or click
          directly on the map below.
        </p>
      )}

      <DynamicPickerMap
        lat={lat}
        lng={lng}
        height={height}
        onMapClick={(clickedLat, clickedLng) =>
          onSelect({ lat: clickedLat, lng: clickedLng })
        }
      />

      <div className="flex items-center justify-between text-xs text-[#78716C] ">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 text-[#1B4D3E] " />
          {hasCoords
            ? `Pinned: ${lat.toFixed(5)}, ${lng.toFixed(5)}`
            : 'Click anywhere on the map or search above to pin coordinates'}
        </span>
        <span className="text-[11px] text-slate-400">OpenStreetMap</span>
      </div>
    </div>
  );
}

export default LocationPicker;
