'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bed,
  CheckCircle2,
  Compass,
  Euro,
  ExternalLink,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Sparkles,
  Train,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import LocationPicker from '@/components/map/LocationPicker';
import RouteMap from '@/components/map/RouteMap';
import { SiteHeader } from '@/components/layout/SiteHeader';
import type { Profile, RouteStop, StopCategory } from '@/lib/types/database';
import {
  calculateBudgetTier,
  calculateTotalBudget,
  formatEur,
  getCategoryBreakdown,
  getTierLabel,
  STOP_CATEGORIES,
} from '@/lib/utils/budgetHelpers';

interface DraftStop {
  id: string;
  day_number: number;
  order_index: number;
  place_name: string;
  city: string;
  category: StopCategory;
  lat: number;
  lng: number;
  cost_eur: number;
  student_hack: string;
  affiliate_url: string;
  notes: string;
}

interface StopFormState {
  place_name: string;
  city: string;
  category: StopCategory;
  lat: string;
  lng: string;
  cost_eur: string;
  student_hack: string;
  affiliate_url: string;
  notes: string;
}

const EMPTY_STOP_FORM: StopFormState = {
  place_name: '',
  city: '',
  category: 'transport',
  lat: '',
  lng: '',
  cost_eur: '0',
  student_hack: '',
  affiliate_url: '',
  notes: '',
};

const POPULAR_COUNTRIES = [
  'Poland',
  'Czechia',
  'Austria',
  'Italy',
  'Germany',
  'France',
  'Spain',
  'Portugal',
  'Hungary',
  'Croatia',
  'Slovakia',
  'Latvia',
  'Estonia',
  'Finland',
  'Serbia',
  'Bosnia and Herzegovina',
  'Netherlands',
  'Belgium',
];

const CATEGORY_CONFIG: Record<
  StopCategory,
  {
    label: string;
    barClass: string;
    pillClass: string;
    activeClass: string;
  }
> = {
  transport: {
    label: 'Transport',
    barClass: 'bg-blue-500',
    pillClass:
      'bg-blue-50 text-blue-700 border-blue-200   ',
    activeClass: 'border-blue-500 bg-blue-50 text-blue-700  ',
  },
  stay: {
    label: 'Stay',
    barClass: 'bg-purple-500',
    pillClass:
      'bg-purple-50 text-purple-700 border-purple-200   ',
    activeClass:
      'border-purple-500 bg-purple-50 text-purple-700  ',
  },
  food: {
    label: 'Food',
    barClass: 'bg-amber-500',
    pillClass:
      'bg-amber-50 text-amber-700 border-amber-200   ',
    activeClass:
      'border-amber-500 bg-amber-50 text-amber-700  ',
  },
  activity: {
    label: 'Activity',
    barClass: 'bg-[#1B4D3E]',
    pillClass:
      'bg-[#E8F0EC] text-[#1B4D3E] border-[#C7DBD1]   ',
    activeClass:
      'border-[#1B4D3E] bg-[#E8F0EC] text-[#1B4D3E]  ',
  },
};

function CategoryIcon({
  category,
  className = 'h-4 w-4',
}: {
  category: StopCategory;
  className?: string;
}) {
  switch (category) {
    case 'transport':
      return <Train className={className} />;
    case 'stay':
      return <Bed className={className} />;
    case 'food':
      return <Utensils className={className} />;
    case 'activity':
      return <Compass className={className} />;
  }
}

function makeTempId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `draft-${crypto.randomUUID()}`;
  }
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function RouteBuilderClient({ profile }: { profile: Profile }) {
  const router = useRouter();

  // Route metadata
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [originCity, setOriginCity] = useState(profile.host_city || '');
  const [countries, setCountries] = useState<string[]>(
    profile.host_country ? [profile.host_country] : [],
  );
  const [countryInput, setCountryInput] = useState('');
  const [durationDays, setDurationDays] = useState(3);

  // Stops & active day
  const [activeDay, setActiveDay] = useState(1);
  const [stops, setStops] = useState<DraftStop[]>([]);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);

  // Add / Edit Stop Form
  const [editingStopId, setEditingStopId] = useState<string | null>(null);
  const [stopForm, setStopForm] = useState<StopFormState>(EMPTY_STOP_FORM);
  const [stopError, setStopError] = useState<string | null>(null);

  // Submission state
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const previewStops: RouteStop[] = useMemo(
    () =>
      stops.map((s) => ({
        id: s.id,
        route_id: 'draft',
        day_number: s.day_number,
        order_index: s.order_index,
        place_name: s.place_name,
        city: s.city,
        category: s.category,
        lat: s.lat,
        lng: s.lng,
        cost_eur: s.cost_eur,
        student_hack: s.student_hack || null,
        affiliate_url: s.affiliate_url || null,
        notes: s.notes || null,
      })),
    [stops],
  );

  const totalEur = useMemo(
    () => calculateTotalBudget(previewStops),
    [previewStops],
  );
  const budgetTier = useMemo(() => calculateBudgetTier(totalEur), [totalEur]);
  const breakdown = useMemo(
    () => getCategoryBreakdown(previewStops),
    [previewStops],
  );

  const activeDayStops = useMemo(
    () =>
      stops
        .filter((s) => s.day_number === activeDay)
        .sort((a, b) => a.order_index - b.order_index),
    [stops, activeDay],
  );

  function addCountry(raw: string) {
    const parts = raw
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setCountries((prev) => {
      const lower = new Set(prev.map((c) => c.toLowerCase()));
      const merged = [...prev];
      for (const item of parts) {
        if (!lower.has(item.toLowerCase())) {
          lower.add(item.toLowerCase());
          merged.push(item);
        }
      }
      return merged;
    });
    setCountryInput('');
  }

  function removeCountry(countryToRemove: string) {
    setCountries((prev) => prev.filter((c) => c !== countryToRemove));
  }

  function handleAddDay() {
    if (durationDays >= 14) return;
    const nextDay = durationDays + 1;
    setDurationDays(nextDay);
    setActiveDay(nextDay);
    setEditingStopId(null);
  }

  function handleRemoveDay(dayToRemove: number) {
    if (durationDays <= 1) return;
    setStops((prev) =>
      prev
        .filter((s) => s.day_number !== dayToRemove)
        .map((s) =>
          s.day_number > dayToRemove
            ? { ...s, day_number: s.day_number - 1 }
            : s,
        ),
    );
    const nextDuration = durationDays - 1;
    setDurationDays(nextDuration);
    if (activeDay > nextDuration) {
      setActiveDay(nextDuration);
    }
    setEditingStopId(null);
  }

  function handleSaveStop() {
    setStopError(null);
    const placeName = stopForm.place_name.trim();
    const city = stopForm.city.trim();
    const parsedLat = Number.parseFloat(stopForm.lat);
    const parsedLng = Number.parseFloat(stopForm.lng);
    const parsedCost = Number.parseFloat(stopForm.cost_eur || '0');

    if (!placeName) {
      setStopError('Enter a place or transport name (e.g., RegioJet Train or Hostel One).');
      return;
    }
    if (!city) {
      setStopError('Enter the city for this stop.');
      return;
    }
    if (
      !Number.isFinite(parsedLat) ||
      !Number.isFinite(parsedLng) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLng < -180 ||
      parsedLng > 180
    ) {
      setStopError('Pin a location on the map or search via OpenStreetMap to set valid coordinates.');
      return;
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      setStopError('Cost in EUR must be 0 or higher.');
      return;
    }

    const trimmedUrl = stopForm.affiliate_url.trim();
    if (trimmedUrl) {
      try {
        const u = new URL(trimmedUrl);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') {
          setStopError('Booking link must begin with http:// or https://.');
          return;
        }
      } catch {
        setStopError('Please enter a valid booking URL or leave it blank.');
        return;
      }
    }

    if (editingStopId) {
      setStops((prev) =>
        prev.map((s) =>
          s.id === editingStopId
            ? {
                ...s,
                day_number: activeDay,
                place_name: placeName,
                city,
                category: stopForm.category,
                lat: Number(parsedLat.toFixed(5)),
                lng: Number(parsedLng.toFixed(5)),
                cost_eur: Math.round(parsedCost * 100) / 100,
                student_hack: stopForm.student_hack.trim(),
                affiliate_url: trimmedUrl,
                notes: stopForm.notes.trim(),
              }
            : s,
        ),
      );
      setSelectedStopId(editingStopId);
      setEditingStopId(null);
    } else {
      const nextIndex = activeDayStops.length + 1;
      const newId = makeTempId();
      const newStop: DraftStop = {
        id: newId,
        day_number: activeDay,
        order_index: nextIndex,
        place_name: placeName,
        city,
        category: stopForm.category,
        lat: Number(parsedLat.toFixed(5)),
        lng: Number(parsedLng.toFixed(5)),
        cost_eur: Math.round(parsedCost * 100) / 100,
        student_hack: stopForm.student_hack.trim(),
        affiliate_url: trimmedUrl,
        notes: stopForm.notes.trim(),
      };
      setStops((prev) => [...prev, newStop]);
      setSelectedStopId(newId);
    }

    setStopForm({
      ...EMPTY_STOP_FORM,
      city,
    });
  }

  function handleStartEditStop(stop: DraftStop) {
    setEditingStopId(stop.id);
    setSelectedStopId(stop.id);
    setActiveDay(stop.day_number);
    setStopError(null);
    setStopForm({
      place_name: stop.place_name,
      city: stop.city,
      category: stop.category,
      lat: String(stop.lat),
      lng: String(stop.lng),
      cost_eur: String(stop.cost_eur),
      student_hack: stop.student_hack,
      affiliate_url: stop.affiliate_url,
      notes: stop.notes,
    });
  }

  function handleDeleteStop(stopId: string) {
    setStops((prev) => {
      const remaining = prev.filter((s) => s.id !== stopId);
      // Re-index order_index per day cleanly
      const byDay = new Map<number, DraftStop[]>();
      for (const s of remaining) {
        const list = byDay.get(s.day_number) ?? [];
        list.push(s);
        byDay.set(s.day_number, list);
      }
      const normalized: DraftStop[] = [];
      for (const list of byDay.values()) {
        list
          .sort((a, b) => a.order_index - b.order_index)
          .forEach((item, idx) =>
            normalized.push({ ...item, order_index: idx + 1 }),
          );
      }
      return normalized;
    });
    if (editingStopId === stopId) {
      setEditingStopId(null);
      setStopForm(EMPTY_STOP_FORM);
    }
    if (selectedStopId === stopId) {
      setSelectedStopId(null);
    }
  }

  function handleMoveStop(stopId: string, direction: 'up' | 'down') {
    const idx = activeDayStops.findIndex((s) => s.id === stopId);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= activeDayStops.length) return;

    const reordered = [...activeDayStops];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);

    const updatedOrders = new Map<string, number>();
    reordered.forEach((s, i) => updatedOrders.set(s.id, i + 1));

    setStops((prev) =>
      prev.map((s) =>
        updatedOrders.has(s.id)
          ? { ...s, order_index: updatedOrders.get(s.id)! }
          : s,
      ),
    );
  }

  async function handlePublishRoute(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (title.trim().length < 3) {
      setSubmitError('Give your route a title (at least 3 characters).');
      return;
    }
    if (!originCity.trim()) {
      setSubmitError('Enter an origin city.');
      return;
    }
    if (countries.length === 0) {
      setSubmitError('Add at least one European country.');
      return;
    }
    if (!description.trim()) {
      setSubmitError('Add a short description explaining why students will love this route.');
      return;
    }
    if (stops.length === 0) {
      setSubmitError('Add at least one itemized stop before publishing.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/routes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          origin_city: originCity.trim(),
          countries,
          duration_days: durationDays,
          is_published: true,
          stops: stops.map((s) => ({
            day_number: s.day_number,
            order_index: s.order_index,
            place_name: s.place_name,
            city: s.city,
            category: s.category,
            lat: s.lat,
            lng: s.lng,
            cost_eur: s.cost_eur,
            student_hack: s.student_hack || null,
            affiliate_url: s.affiliate_url || null,
            notes: s.notes || null,
          })),
        }),
      });

      const data = (await response.json()) as {
        route?: { id: string };
        error?: string;
      };

      if (!response.ok || !data.route) {
        setSubmitError(data.error ?? 'Could not publish route. Please check all fields.');
        setIsSubmitting(false);
        return;
      }

      router.push(`/routes/${data.route.id}`);
      router.refresh();
    } catch {
      setSubmitError('Network error while publishing route. Please try again.');
      setIsSubmitting(false);
    }
  }

  const parsedPickerLat = Number.parseFloat(stopForm.lat);
  const parsedPickerLng = Number.parseFloat(stopForm.lng);

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917]">
      <SiteHeader profile={profile} active="new" />

      <main className="mx-auto max-w-6xl px-4 py-8 pb-28 sm:px-6 lg:pb-14">
        <div className="mb-6 flex flex-col gap-2 border-b border-[#E5DEC9] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium tracking-[0.14em] text-[#C25934] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              Verified Student Itinerary Builder
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl ">
              Create a Multi-Day Budget Route
            </h1>
            <p className="mt-1 text-sm text-[#57534E] ">
              Pin every train, hostel, canteen, and student hack—EuroTrail calculates your exact Euro total and budget tier automatically.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => void handlePublishRoute(e)}
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          {/* Left Column: Route Details + Day-by-Day Stop Builder */}
          <div className="space-y-6 lg:col-span-7">
            {/* Section 1: Route Metadata */}
            <section className="rounded-2xl border border-[#E5DEC9] bg-white p-5 shadow-sm  ">
              <h2 className="text-base font-semibold text-[#1C1917] ">
                1. Route Overview
              </h2>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#57534E] ">
                    Route Title *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Alpine Student Express: Munich – Innsbruck – Verona"
                    className="w-full rounded-xl border border-[#D8CFC0] bg-white px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-slate-400 focus:border-[#1B4D3E] focus:outline-none focus:ring-2 focus:ring-emerald-500/20   "
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#57534E] ">
                    Origin City *
                  </label>
                  <input
                    type="text"
                    value={originCity}
                    onChange={(e) => setOriginCity(e.target.value)}
                    placeholder="e.g. Prague"
                    className="w-full rounded-xl border border-[#D8CFC0] bg-white px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-slate-400 focus:border-[#1B4D3E] focus:outline-none focus:ring-2 focus:ring-emerald-500/20   "
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#57534E] ">
                    Duration (Days) *
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRemoveDay(durationDays)}
                      disabled={durationDays <= 1}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D8CFC0] bg-white text-[#44403C] transition hover:bg-[#F2EDE4] disabled:opacity-40   "
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={14}
                      value={durationDays}
                      onChange={(e) => {
                        const val = Math.min(
                          14,
                          Math.max(1, Number.parseInt(e.target.value || '1', 10)),
                        );
                        setDurationDays(val);
                        if (activeDay > val) setActiveDay(val);
                      }}
                      className="h-10 w-20 rounded-xl border border-[#D8CFC0] bg-white text-center text-sm font-semibold text-[#1C1917] focus:border-[#1B4D3E] focus:outline-none   "
                    />
                    <button
                      type="button"
                      onClick={handleAddDay}
                      disabled={durationDays >= 14}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D8CFC0] bg-white text-[#44403C] transition hover:bg-[#F2EDE4] disabled:opacity-40   "
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#57534E] ">
                    Countries Covered *
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {countries.map((country) => (
                      <span
                        key={country}
                        className="inline-flex items-center gap-1 rounded-full bg-[#E8F0EC] px-3 py-1 text-xs font-semibold text-[#143B2F]  "
                      >
                        {country}
                        <button
                          type="button"
                          onClick={() => removeCountry(country)}
                          className="rounded-full p-0.5 hover:bg-emerald-200 :bg-emerald-900"
                          aria-label={`Remove ${country}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={countryInput}
                      onChange={(e) => setCountryInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault();
                          addCountry(countryInput);
                        }
                      }}
                      placeholder="Type a country and press Enter (e.g. Germany, Austria)…"
                      className="flex-1 rounded-xl border border-[#D8CFC0] bg-white px-3.5 py-2 text-sm text-[#1C1917] placeholder:text-slate-400 focus:border-[#1B4D3E] focus:outline-none   "
                    />
                    <button
                      type="button"
                      onClick={() => addCountry(countryInput)}
                      className="rounded-xl bg-[#1B4D3E] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800  :bg-slate-700"
                    >
                      Add
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {POPULAR_COUNTRIES.filter(
                      (c) =>
                        !countries.some(
                          (existing) =>
                            existing.toLowerCase() === c.toLowerCase(),
                        ),
                    )
                      .slice(0, 8)
                      .map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => addCountry(suggestion)}
                          className="rounded-full border border-[#E5DEC9] bg-[#FAF7F2] px-2.5 py-0.5 text-[11px] font-medium text-[#57534E] transition hover:border-emerald-300 hover:bg-[#E8F0EC] hover:text-[#1B4D3E]   "
                        >
                          + {suggestion}
                        </button>
                      ))}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#57534E] ">
                    Description & Key Strategy *
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Share how you kept costs low—night buses, ISIC discounts, free hostel dinners, best season to go…"
                    className="w-full rounded-xl border border-[#D8CFC0] bg-white px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-slate-400 focus:border-[#1B4D3E] focus:outline-none focus:ring-2 focus:ring-emerald-500/20   "
                  />
                </div>
              </div>
            </section>

            {/* Section 2: Day-by-Day Stop Builder */}
            <section className="rounded-2xl border border-[#E5DEC9] bg-white p-5 shadow-sm  ">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#1C1917] ">
                  2. Day-by-Day Stops ({stops.length} total)
                </h2>
                <button
                  type="button"
                  onClick={handleAddDay}
                  disabled={durationDays >= 14}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#C7DBD1] bg-[#E8F0EC] px-2.5 py-1 text-xs font-semibold text-[#1B4D3E] transition hover:bg-[#E8F0EC] disabled:opacity-40   "
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Day
                </button>
              </div>

              {/* Day Tabs */}
              <div className="mt-3 flex flex-wrap gap-2">
                {Array.from({ length: durationDays }, (_, i) => i + 1).map(
                  (dayNum) => {
                    const dayStops = stops.filter(
                      (s) => s.day_number === dayNum,
                    );
                    const dayCost = calculateTotalBudget(dayStops);
                    const isActive = activeDay === dayNum;
                    return (
                      <div key={dayNum} className="inline-flex items-center">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveDay(dayNum);
                            setEditingStopId(null);
                          }}
                          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                            isActive
                              ? 'border-[#1B4D3E] bg-[#1B4D3E] text-white shadow-sm'
                              : 'border-[#E5DEC9] bg-[#FAF7F2] text-[#44403C] hover:border-[#D8CFC0]   '
                          }`}
                        >
                          <span>Day {dayNum}</span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-slate-200 text-[#44403C]  '
                            }`}
                          >
                            {dayStops.length} · {formatEur(dayCost)}
                          </span>
                        </button>
                      </div>
                    );
                  },
                )}
              </div>

              {/* Existing Stops on Active Day */}
              <div className="mt-4 space-y-2.5">
                {activeDayStops.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D8CFC0] bg-[#FAF7F2] px-4 py-5 text-center text-xs text-[#78716C]   ">
                    No stops on Day {activeDay} yet. Use the form below to pin your first transport, hostel, food, or activity stop.
                  </div>
                ) : (
                  activeDayStops.map((stop, idx) => {
                    const cfg = CATEGORY_CONFIG[stop.category];
                    const isSelected = selectedStopId === stop.id;
                    return (
                      <div
                        key={stop.id}
                        onClick={() => setSelectedStopId(stop.id)}
                        className={`cursor-pointer rounded-xl border p-3.5 transition ${
                          isSelected
                            ? 'border-[#1B4D3E] bg-[#E8F0EC] ring-1 ring-emerald-500/30 '
                            : 'border-[#E5DEC9] bg-white hover:border-[#D8CFC0]  '
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1B4D3E] text-[11px] font-bold text-white ">
                                {idx + 1}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${cfg.pillClass}`}
                              >
                                <CategoryIcon
                                  category={stop.category}
                                  className="h-3 w-3"
                                />
                                {cfg.label}
                              </span>
                              <span className="text-xs text-[#78716C] ">
                                {stop.city}
                              </span>
                            </div>
                            <p className="font-semibold text-sm text-[#1C1917] ">
                              {stop.place_name}
                            </p>
                            {stop.student_hack && (
                              <p className="text-xs text-[#1B4D3E] ">
                                <span className="font-semibold">Hack: </span>
                                {stop.student_hack}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {stop.lat.toFixed(4)}, {stop.lng.toFixed(4)}
                              </span>
                              {stop.affiliate_url && (
                                <span className="inline-flex items-center gap-1 text-[#1B4D3E] ">
                                  <ExternalLink className="h-3 w-3" />
                                  Booking link attached
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-2">
                            <span className="rounded-lg bg-[#F2EDE4] px-2.5 py-1 text-sm font-bold text-[#1C1917]  ">
                              {formatEur(stop.cost_eur)}
                            </span>
                            <div
                              className="flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => handleMoveStop(stop.id, 'up')}
                                disabled={idx === 0}
                                className="rounded-lg p-1 text-[#78716C] hover:bg-[#F2EDE4] disabled:opacity-30 :bg-slate-800"
                                title="Move up"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveStop(stop.id, 'down')}
                                disabled={idx === activeDayStops.length - 1}
                                className="rounded-lg p-1 text-[#78716C] hover:bg-[#F2EDE4] disabled:opacity-30 :bg-slate-800"
                                title="Move down"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStartEditStop(stop)}
                                className="rounded-lg p-1 text-[#78716C] hover:bg-[#F2EDE4] hover:text-[#1B4D3E] :bg-slate-800"
                                title="Edit stop"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteStop(stop.id)}
                                className="rounded-lg p-1 text-[#78716C] hover:bg-red-50 hover:text-red-600 :bg-red-950/40"
                                title="Delete stop"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Stop Creator / Editor Panel */}
              <div className="mt-5 rounded-2xl border border-[#E5DEC9] bg-[#FAF7F2] p-4  ">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#1C1917] ">
                    {editingStopId
                      ? `Editing Stop on Day ${activeDay}`
                      : `Add Stop to Day ${activeDay}`}
                  </h3>
                  {editingStopId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStopId(null);
                        setStopForm(EMPTY_STOP_FORM);
                        setStopError(null);
                      }}
                      className="text-xs font-medium text-[#78716C] hover:text-[#292524] :text-slate-200"
                    >
                      Cancel edit
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  {/* Category Selector */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {STOP_CATEGORIES.map((cat) => {
                      const cfg = CATEGORY_CONFIG[cat];
                      const active = stopForm.category === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() =>
                            setStopForm((prev) => ({ ...prev, category: cat }))
                          }
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                            active
                              ? cfg.activeClass
                              : 'border-[#E5DEC9] bg-white text-[#57534E] hover:border-[#D8CFC0]   '
                          }`}
                        >
                          <CategoryIcon category={cat} className="h-3.5 w-3.5" />
                          {cfg.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Interactive Map / Nominatim Location Picker */}
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#57534E] ">
                      Pin Stop Coordinates *
                    </label>
                    <LocationPicker
                      lat={
                        Number.isFinite(parsedPickerLat)
                          ? parsedPickerLat
                          : null
                      }
                      lng={
                        Number.isFinite(parsedPickerLng)
                          ? parsedPickerLng
                          : null
                      }
                      onSelect={(loc) => {
                        setStopForm((prev) => ({
                          ...prev,
                          lat: String(loc.lat),
                          lng: String(loc.lng),
                          place_name:
                            !prev.place_name && loc.placeName
                              ? loc.placeName
                              : prev.place_name,
                          city:
                            !prev.city && loc.city ? loc.city : prev.city,
                        }));
                      }}
                    />
                  </div>

                  {/* Stop Fields */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-[#57534E] ">
                        Place / Transit Name *
                      </label>
                      <input
                        type="text"
                        value={stopForm.place_name}
                        onChange={(e) =>
                          setStopForm((prev) => ({
                            ...prev,
                            place_name: e.target.value,
                          }))
                        }
                        placeholder="e.g. RegioJet Train: Prague → Vienna"
                        className="w-full rounded-xl border border-[#D8CFC0] bg-white px-3 py-2 text-sm text-[#1C1917] placeholder:text-slate-400 focus:border-[#1B4D3E] focus:outline-none   "
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#57534E] ">
                        City *
                      </label>
                      <input
                        type="text"
                        value={stopForm.city}
                        onChange={(e) =>
                          setStopForm((prev) => ({
                            ...prev,
                            city: e.target.value,
                          }))
                        }
                        placeholder="e.g. Vienna"
                        className="w-full rounded-xl border border-[#D8CFC0] bg-white px-3 py-2 text-sm text-[#1C1917] placeholder:text-slate-400 focus:border-[#1B4D3E] focus:outline-none   "
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#57534E] ">
                        Cost (EUR) *
                      </label>
                      <div className="relative">
                        <Euro className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={stopForm.cost_eur}
                          onChange={(e) =>
                            setStopForm((prev) => ({
                              ...prev,
                              cost_eur: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-[#D8CFC0] bg-white py-2 pl-9 pr-3 text-sm font-semibold text-[#1C1917] focus:border-[#1B4D3E] focus:outline-none   "
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#57534E] ">
                        Latitude *
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={stopForm.lat}
                        onChange={(e) =>
                          setStopForm((prev) => ({
                            ...prev,
                            lat: e.target.value,
                          }))
                        }
                        placeholder="50.0846"
                        className="w-full rounded-xl border border-[#D8CFC0] bg-white px-3 py-2 font-mono text-xs text-[#1C1917] focus:border-[#1B4D3E] focus:outline-none   "
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#57534E] ">
                        Longitude *
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={stopForm.lng}
                        onChange={(e) =>
                          setStopForm((prev) => ({
                            ...prev,
                            lng: e.target.value,
                          }))
                        }
                        placeholder="14.4216"
                        className="w-full rounded-xl border border-[#D8CFC0] bg-white px-3 py-2 font-mono text-xs text-[#1C1917] focus:border-[#1B4D3E] focus:outline-none   "
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-[#1B4D3E] ">
                        Student Discount Hack (ISIC / ESNcard / Youth Fare)
                      </label>
                      <input
                        type="text"
                        value={stopForm.student_hack}
                        onChange={(e) =>
                          setStopForm((prev) => ({
                            ...prev,
                            student_hack: e.target.value,
                          }))
                        }
                        placeholder="e.g. Show ISIC card for 50% off museum entry or free hostel pasta night…"
                        className="w-full rounded-xl border border-[#C7DBD1] bg-[#E8F0EC] px-3 py-2 text-sm text-[#1C1917] placeholder:text-slate-400 focus:border-[#1B4D3E] focus:outline-none   "
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#57534E] ">
                        Booking / Affiliate Link (optional)
                      </label>
                      <input
                        type="url"
                        value={stopForm.affiliate_url}
                        onChange={(e) =>
                          setStopForm((prev) => ({
                            ...prev,
                            affiliate_url: e.target.value,
                          }))
                        }
                        placeholder="https://..."
                        className="w-full rounded-xl border border-[#D8CFC0] bg-white px-3 py-2 text-sm text-[#1C1917] placeholder:text-slate-400 focus:border-[#1B4D3E] focus:outline-none   "
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#57534E] ">
                        Extra Notes (optional)
                      </label>
                      <input
                        type="text"
                        value={stopForm.notes}
                        onChange={(e) =>
                          setStopForm((prev) => ({
                            ...prev,
                            notes: e.target.value,
                          }))
                        }
                        placeholder="e.g. Book 14 days early, sit on right side"
                        className="w-full rounded-xl border border-[#D8CFC0] bg-white px-3 py-2 text-sm text-[#1C1917] placeholder:text-slate-400 focus:border-[#1B4D3E] focus:outline-none   "
                      />
                    </div>
                  </div>

                  {stopError && (
                    <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700   ">
                      {stopError}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={handleSaveStop}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B4D3E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800  :bg-[#1B4D3E]"
                  >
                    <Plus className="h-4 w-4" />
                    {editingStopId
                      ? 'Save Stop Changes'
                      : `Add Stop to Day ${activeDay}`}
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Live Map Preview + Sticky Live Budget & Tier Counter */}
          <aside className="space-y-5 lg:col-span-5">
            <div className="lg:sticky lg:top-20 space-y-5">
              {/* Live Route Map */}
              <div className="rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-sm  ">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#1C1917] ">
                    Live Trail Map Preview
                  </h2>
                  <span className="text-xs font-medium text-[#78716C] ">
                    {stops.length} {stops.length === 1 ? 'stop' : 'stops'} pinned
                  </span>
                </div>
                <RouteMap
                  stops={previewStops}
                  height="340px"
                  selectedStopId={selectedStopId}
                  onSelectStop={(stop) => {
                    setSelectedStopId(stop.id);
                    setActiveDay(stop.day_number);
                  }}
                />
              </div>

              {/* Sticky Live Euro Total & Tier Counter */}
              <div className="rounded-2xl border border-[#C7DBD1] bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 p-5 text-white shadow-lg">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      Live Itemized Total
                    </p>
                    <p className="mt-1 text-4xl font-extrabold tracking-tight">
                      {formatEur(totalEur)}
                    </p>
                    <p className="mt-1 text-xs text-slate-300">
                      ~{formatEur(durationDays > 0 ? totalEur / durationDays : 0)} / day across {durationDays}{' '}
                      {durationDays === 1 ? 'day' : 'days'}
                    </p>
                  </div>
                  <span className="inline-flex items-center rounded-full border border-emerald-400/40 bg-[#1B4D3E]/20 px-3 py-1 text-xs font-bold text-emerald-300">
                    {getTierLabel(budgetTier)}
                  </span>
                </div>

                {/* Live Category Segmented Bar */}
                <div className="mt-4">
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                    {STOP_CATEGORIES.map((cat) => {
                      const pct = breakdown[cat].percentage;
                      if (pct <= 0) return null;
                      return (
                        <div
                          key={cat}
                          style={{ width: `${pct}%` }}
                          className={`${CATEGORY_CONFIG[cat].barClass} transition-all duration-300`}
                          title={`${CATEGORY_CONFIG[cat].label}: ${formatEur(breakdown[cat].total)} (${pct}%)`}
                        />
                      );
                    })}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    {STOP_CATEGORIES.map((cat) => (
                      <div
                        key={cat}
                        className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5"
                      >
                        <span className="inline-flex items-center gap-1.5 text-slate-300">
                          <span
                            className={`h-2 w-2 rounded-full ${CATEGORY_CONFIG[cat].barClass}`}
                          />
                          {CATEGORY_CONFIG[cat].label}
                        </span>
                        <span className="font-semibold text-white">
                          {formatEur(breakdown[cat].total)}{' '}
                          <span className="text-slate-400">
                            ({breakdown[cat].percentage}%)
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {submitError && (
                  <p className="mt-4 rounded-xl border border-red-400/40 bg-red-500/15 px-3 py-2 text-xs font-medium text-red-200">
                    {submitError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B4D3E] px-5 py-3 text-sm font-bold text-slate-950 shadow-md transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Publishing Route…
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Publish Verified Route
                    </>
                  )}
                </button>
              </div>
            </div>
          </aside>
        </form>
      </main>

      {/* Mobile Sticky Bottom Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E5DEC9] bg-white/95 px-4 py-3 shadow-lg backdrop-blur-md lg:hidden  ">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold text-[#1C1917] ">
                {formatEur(totalEur)}
              </span>
              <span className="rounded-full bg-[#E8F0EC] px-2 py-0.5 text-[11px] font-bold text-[#143B2F]  ">
                {getTierLabel(budgetTier)}
              </span>
            </div>
            <p className="text-[11px] text-[#78716C] ">
              {stops.length} stops · {durationDays}d
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={(e) => void handlePublishRoute(e)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4D3E] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#1B4D3E] disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Publish
          </button>
        </div>
      </div>
    </div>
  );
}
