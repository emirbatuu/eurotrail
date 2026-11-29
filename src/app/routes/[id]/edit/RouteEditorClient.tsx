'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Loader2,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import LocationPicker from '@/components/map/LocationPicker';
import RouteMap from '@/components/map/RouteMap';
import BudgetBar from '@/components/routes/BudgetBar';
import { SiteHeader } from '@/components/layout/SiteHeader';
import type {
  Profile,
  RouteStop,
  RouteWithDetails,
  StopCategory,
} from '@/lib/types/database';
import {
  calculateBudgetTier,
  calculateTotalBudget,
  formatEur,
  getTierLabel,
  STOP_CATEGORIES,
} from '@/lib/utils/budgetHelpers';

interface RouteEditorClientProps {
  initialRoute: RouteWithDetails;
  currentUser: Profile;
}

interface StopDraft {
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

function toDraft(stop: RouteStop): StopDraft {
  return {
    id: stop.id,
    day_number: stop.day_number,
    order_index: stop.order_index,
    place_name: stop.place_name,
    city: stop.city,
    category: stop.category,
    lat: stop.lat,
    lng: stop.lng,
    cost_eur: stop.cost_eur,
    student_hack: stop.student_hack ?? '',
    affiliate_url: stop.affiliate_url ?? '',
    notes: stop.notes ?? '',
  };
}

function makeEmptyStopForm(dayNumber: number, fallbackCity: string) {
  return {
    place_name: '',
    city: fallbackCity,
    category: 'activity' as StopCategory,
    lat: 50.0755,
    lng: 14.4378,
    cost_eur: '0',
    student_hack: '',
    affiliate_url: '',
    notes: '',
    day_number: dayNumber,
  };
}

export default function RouteEditorClient({
  initialRoute,
  currentUser,
}: RouteEditorClientProps) {
  const router = useRouter();

  const [title, setTitle] = useState(initialRoute.title);
  const [description, setDescription] = useState(initialRoute.description);
  const [originCity, setOriginCity] = useState(initialRoute.origin_city);
  const [countriesText, setCountriesText] = useState(
    initialRoute.countries.join(', '),
  );
  const [durationDays, setDurationDays] = useState(initialRoute.duration_days);
  const [isPublished, setIsPublished] = useState(initialRoute.is_published);

  const [stops, setStops] = useState<StopDraft[]>(() =>
    initialRoute.stops.map(toDraft),
  );
  const [activeDay, setActiveDay] = useState<number>(1);
  const [editingStopId, setEditingStopId] = useState<string | null>(null);
  const [stopForm, setStopForm] = useState(() =>
    makeEmptyStopForm(1, initialRoute.origin_city),
  );
  const [stopFormError, setStopFormError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const previewStops: RouteStop[] = useMemo(
    () =>
      stops.map((s) => ({
        id: s.id,
        route_id: initialRoute.id,
        day_number: s.day_number,
        order_index: s.order_index,
        place_name: s.place_name,
        city: s.city,
        category: s.category,
        lat: s.lat,
        lng: s.lng,
        cost_eur: s.cost_eur,
        student_hack: s.student_hack.trim() || null,
        affiliate_url: s.affiliate_url.trim() || null,
        notes: s.notes.trim() || null,
      })),
    [stops, initialRoute.id],
  );

  const liveTotal = useMemo(
    () => calculateTotalBudget(previewStops),
    [previewStops],
  );
  const liveTier = useMemo(() => calculateBudgetTier(liveTotal), [liveTotal]);

  const activeDayStops = useMemo(
    () =>
      stops
        .filter((s) => s.day_number === activeDay)
        .sort((a, b) => a.order_index - b.order_index),
    [stops, activeDay],
  );

  function normalizeDayOrders(list: StopDraft[], dayNum: number): StopDraft[] {
    let idx = 1;
    return list.map((s) => {
      if (s.day_number !== dayNum) return s;
      const updated = { ...s, order_index: idx };
      idx += 1;
      return updated;
    });
  }

  function startEditStop(stop: StopDraft) {
    setEditingStopId(stop.id);
    setActiveDay(stop.day_number);
    setStopForm({
      place_name: stop.place_name,
      city: stop.city,
      category: stop.category,
      lat: stop.lat,
      lng: stop.lng,
      cost_eur: String(stop.cost_eur),
      student_hack: stop.student_hack,
      affiliate_url: stop.affiliate_url,
      notes: stop.notes,
      day_number: stop.day_number,
    });
    setStopFormError(null);
  }

  function resetStopForm(targetDay = activeDay) {
    setEditingStopId(null);
    const lastStop = stops[stops.length - 1];
    setStopForm({
      ...makeEmptyStopForm(targetDay, lastStop?.city || originCity),
      lat: lastStop?.lat ?? 50.0755,
      lng: lastStop?.lng ?? 14.4378,
    });
    setStopFormError(null);
  }

  function handleSaveStopDraft(e: React.FormEvent) {
    e.preventDefault();
    const placeName = stopForm.place_name.trim();
    const city = stopForm.city.trim();
    const costNum = Number(stopForm.cost_eur);
    const latNum = Number(stopForm.lat);
    const lngNum = Number(stopForm.lng);

    if (!placeName) {
      setStopFormError('Please enter a place or transit name.');
      return;
    }
    if (!city) {
      setStopFormError('Please enter the city for this stop.');
      return;
    }
    if (!Number.isFinite(costNum) || costNum < 0) {
      setStopFormError('Cost must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
      setStopFormError('Pick a valid location on the map.');
      return;
    }

    const dayNum = Math.max(1, Math.min(durationDays, stopForm.day_number));

    if (editingStopId) {
      setStops((prev) =>
        normalizeDayOrders(
          prev.map((s) =>
            s.id === editingStopId
              ? {
                  ...s,
                  day_number: dayNum,
                  place_name: placeName,
                  city,
                  category: stopForm.category,
                  lat: latNum,
                  lng: lngNum,
                  cost_eur: Math.round(costNum * 100) / 100,
                  student_hack: stopForm.student_hack.trim(),
                  affiliate_url: stopForm.affiliate_url.trim(),
                  notes: stopForm.notes.trim(),
                }
              : s,
          ),
          dayNum,
        ),
      );
    } else {
      const nextIndex =
        stops.filter((s) => s.day_number === dayNum).length + 1;
      const newStop: StopDraft = {
        id: `draft-stop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        day_number: dayNum,
        order_index: nextIndex,
        place_name: placeName,
        city,
        category: stopForm.category,
        lat: latNum,
        lng: lngNum,
        cost_eur: Math.round(costNum * 100) / 100,
        student_hack: stopForm.student_hack.trim(),
        affiliate_url: stopForm.affiliate_url.trim(),
        notes: stopForm.notes.trim(),
      };
      setStops((prev) => [...prev, newStop]);
    }

    setActiveDay(dayNum);
    resetStopForm(dayNum);
  }

  function handleRemoveStop(stopId: string) {
    const target = stops.find((s) => s.id === stopId);
    if (!target) return;
    setStops((prev) =>
      normalizeDayOrders(
        prev.filter((s) => s.id !== stopId),
        target.day_number,
      ),
    );
    if (editingStopId === stopId) {
      resetStopForm(activeDay);
    }
  }

  function handleMoveStop(stopId: string, direction: -1 | 1) {
    const dayStops = stops
      .filter((s) => s.day_number === activeDay)
      .sort((a, b) => a.order_index - b.order_index);
    const idx = dayStops.findIndex((s) => s.id === stopId);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= dayStops.length) return;

    const reordered = [...dayStops];
    const temp = reordered[idx];
    reordered[idx] = reordered[swapIdx];
    reordered[swapIdx] = temp;

    const updatedDayStops = reordered.map((s, i) => ({
      ...s,
      order_index: i + 1,
    }));
    const otherStops = stops.filter((s) => s.day_number !== activeDay);
    setStops([...otherStops, ...updatedDayStops]);
  }

  function handleAddDay() {
    const nextDay = durationDays + 1;
    setDurationDays(nextDay);
    setActiveDay(nextDay);
    setStopForm((prev) => ({ ...prev, day_number: nextDay }));
  }

  async function handleSaveRoute() {
    setErrorMessage(null);

    const countries = countriesText
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    if (title.trim().length < 3) {
      setErrorMessage('Route title must be at least 3 characters.');
      return;
    }
    if (originCity.trim().length < 2) {
      setErrorMessage('Origin city is required.');
      return;
    }
    if (countries.length === 0) {
      setErrorMessage('Enter at least one country (comma separated).');
      return;
    }
    if (stops.length === 0) {
      setErrorMessage('Add at least one stop before saving.');
      return;
    }

    setSaving(true);
    try {
      const sortedPayloadStops = [...stops]
        .sort((a, b) =>
          a.day_number !== b.day_number
            ? a.day_number - b.day_number
            : a.order_index - b.order_index,
        )
        .map((s) => ({
          id: s.id.startsWith('draft-stop-') ? undefined : s.id,
          day_number: s.day_number,
          order_index: s.order_index,
          place_name: s.place_name,
          city: s.city,
          category: s.category,
          lat: s.lat,
          lng: s.lng,
          cost_eur: s.cost_eur,
          student_hack: s.student_hack.trim() || null,
          affiliate_url: s.affiliate_url.trim() || null,
          notes: s.notes.trim() || null,
        }));

      const res = await fetch(
        `/api/routes/${encodeURIComponent(initialRoute.id)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
            origin_city: originCity.trim(),
            countries,
            duration_days: durationDays,
            is_published: isPublished,
            stops: sortedPayloadStops,
          }),
        },
      );

      const data = (await res.json()) as {
        route?: RouteWithDetails;
        error?: string;
      };

      if (!res.ok) {
        setErrorMessage(data.error ?? 'Failed to save route updates.');
        return;
      }

      router.push(`/routes/${initialRoute.id}`);
      router.refresh();
    } catch {
      setErrorMessage('Network error while saving route.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRoute() {
    setDeleting(true);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/routes/${encodeURIComponent(initialRoute.id)}`,
        {
          method: 'DELETE',
        },
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setErrorMessage(data.error ?? 'Could not delete route.');
        setConfirmDelete(false);
        return;
      }
      router.push('/profile');
      router.refresh();
    } catch {
      setErrorMessage('Network error while deleting route.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] pb-24">
      <SiteHeader profile={currentUser} active="route" />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5DEC9] pb-6">
          <div>
            <Link
              href={`/routes/${initialRoute.id}`}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1B4D3E]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to itinerary
            </Link>
            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C1917]">
              Edit &amp; Customize Route
            </h1>
            <p className="mt-1 text-sm text-[#57534E] ">
              Update stops, adjust Euro costs, or swap student hacks—total
              budget &amp; tier recalculate automatically.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {confirmDelete ? (
              <div className="flex items-center gap-2 rounded-xl border border-red-300  bg-red-50  px-3 py-2">
                <span className="text-xs font-bold text-red-700 ">
                  Delete route permanently?
                </span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteRoute}
                  className="rounded-lg bg-red-600 hover:bg-red-500 px-2.5 py-1 text-xs font-bold text-white"
                >
                  {deleting ? 'Deleting...' : 'Confirm'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg px-2 py-1 text-xs font-semibold text-[#57534E] "
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CFC0]  hover:border-red-400 hover:text-red-600 :text-red-400 px-3.5 py-2.5 text-sm font-semibold text-[#44403C]  transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={handleSaveRoute}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1B4D3E] hover:bg-[#1B4D3E] disabled:opacity-60 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>

        {errorMessage ? (
          <div className="rounded-xl border border-red-200  bg-red-50  px-4 py-3 text-sm font-medium text-red-700 ">
            {errorMessage}
          </div>
        ) : null}

        {/* Route Details + Live Map Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Route Metadata & Day Stops */}
          <div className="lg:col-span-7 space-y-6">
            <section className="rounded-2xl border border-[#E5DEC9]  bg-white  p-5 sm:p-6 space-y-4">
              <h2 className="text-lg font-bold">Route Details</h2>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#57534E] ">
                  Route Title
                </span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC0]  bg-[#FAF7F2]  px-3.5 py-2.5 text-sm font-medium focus:border-[#1B4D3E] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#57534E] ">
                  Description
                </span>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC0]  bg-[#FAF7F2]  px-3.5 py-2.5 text-sm focus:border-[#1B4D3E] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#57534E] ">
                    Origin City
                  </span>
                  <input
                    type="text"
                    value={originCity}
                    onChange={(e) => setOriginCity(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC0]  bg-[#FAF7F2]  px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#57534E] ">
                    Countries (comma-separated)
                  </span>
                  <input
                    type="text"
                    value={countriesText}
                    onChange={(e) => setCountriesText(e.target.value)}
                    placeholder="Czechia, Austria"
                    className="w-full rounded-xl border border-[#D8CFC0]  bg-[#FAF7F2]  px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#57534E] ">
                    Duration (days)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={durationDays}
                    onChange={(e) => {
                      const next = Math.max(1, Number(e.target.value) || 1);
                      setDurationDays(next);
                      if (activeDay > next) setActiveDay(next);
                    }}
                    className="w-full rounded-xl border border-[#D8CFC0]  bg-[#FAF7F2]  px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                  />
                </label>
              </div>

              <label className="inline-flex items-center gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="h-4 w-4 rounded border-[#D8CFC0] text-[#1B4D3E] focus:ring-emerald-500"
                />
                <span className="text-xs sm:text-sm font-medium text-[#44403C] ">
                  Published in Explore feed
                </span>
              </label>
            </section>

            {/* Day Tabs & Stops List */}
            <section className="rounded-2xl border border-[#E5DEC9]  bg-white  p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {Array.from({ length: durationDays }, (_, i) => i + 1).map(
                    (dayNum) => (
                      <button
                        key={dayNum}
                        type="button"
                        onClick={() => {
                          setActiveDay(dayNum);
                          setStopForm((prev) => ({
                            ...prev,
                            day_number: dayNum,
                          }));
                        }}
                        className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                          activeDay === dayNum
                            ? 'bg-[#1B4D3E] text-white'
                            : 'bg-[#F2EDE4]  text-[#57534E]  hover:bg-slate-200 :bg-slate-700'
                        }`}
                      >
                        Day {dayNum} (
                        {stops.filter((s) => s.day_number === dayNum).length})
                      </button>
                    ),
                  )}
                  <button
                    type="button"
                    onClick={handleAddDay}
                    className="inline-flex items-center gap-1 rounded-xl border border-dashed border-[#D8CFC0]  px-3 py-1.5 text-xs font-semibold text-[#57534E]  hover:border-[#1B4D3E] hover:text-[#1B4D3E]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Day
                  </button>
                </div>
              </div>

              {activeDayStops.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#D8CFC0]  p-5 text-center text-sm text-[#78716C] ">
                  No stops on Day {activeDay} yet. Add one below!
                </p>
              ) : (
                <ul className="space-y-3">
                  {activeDayStops.map((stop, idx) => (
                    <li
                      key={stop.id}
                      className={`rounded-xl border p-3.5 transition-colors ${
                        editingStopId === stop.id
                          ? 'border-[#1B4D3E] bg-[#E8F0EC] '
                          : 'border-[#E5DEC9]  bg-[#FAF7F2] '
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-[#1B4D3E] ">
                              #{idx + 1} · {stop.category}
                            </span>
                            <span className="text-xs text-[#78716C] ">
                              {stop.city}
                            </span>
                            <span className="text-xs font-extrabold text-[#1C1917] ">
                              {formatEur(stop.cost_eur)}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-bold text-[#1C1917] ">
                            {stop.place_name}
                          </p>
                          {stop.student_hack ? (
                            <p className="mt-1 flex items-center gap-1 text-xs text-[#1B4D3E] ">
                              <Sparkles className="h-3 w-3 shrink-0" />
                              <span className="truncate">{stop.student_hack}</span>
                            </p>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveStop(stop.id, -1)}
                            className="rounded-lg p-1.5 text-[#78716C] hover:bg-slate-200 :bg-slate-800 disabled:opacity-30"
                            title="Move up"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activeDayStops.length - 1}
                            onClick={() => handleMoveStop(stop.id, 1)}
                            className="rounded-lg p-1.5 text-[#78716C] hover:bg-slate-200 :bg-slate-800 disabled:opacity-30"
                            title="Move down"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditStop(stop)}
                            className="rounded-lg p-1.5 text-[#1B4D3E] hover:bg-[#E8F0EC] :bg-emerald-950"
                            title="Edit stop"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveStop(stop.id)}
                            className="rounded-lg p-1.5 text-red-500 hover:bg-red-100 :bg-red-950"
                            title="Delete stop"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {/* Add / Edit Stop Form */}
              <form
                onSubmit={handleSaveStopDraft}
                className="border-t border-[#E5DEC9]  pt-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#1C1917] ">
                    {editingStopId
                      ? `Editing Stop (Day ${stopForm.day_number})`
                      : `Add Stop to Day ${activeDay}`}
                  </h3>
                  {editingStopId ? (
                    <button
                      type="button"
                      onClick={() => resetStopForm(activeDay)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#78716C] hover:text-[#1C1917] :text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                      Cancel edit
                    </button>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#57534E] ">
                      Place / Transit Name *
                    </span>
                    <input
                      type="text"
                      value={stopForm.place_name}
                      onChange={(e) =>
                        setStopForm((p) => ({
                          ...p,
                          place_name: e.target.value,
                        }))
                      }
                      placeholder="e.g., RegioJet Train or Bar Mleczny"
                      className="w-full rounded-xl border border-[#D8CFC0]  bg-[#FAF7F2]  px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#57534E] ">
                      City *
                    </span>
                    <input
                      type="text"
                      value={stopForm.city}
                      onChange={(e) =>
                        setStopForm((p) => ({ ...p, city: e.target.value }))
                      }
                      placeholder="e.g., Prague"
                      className="w-full rounded-xl border border-[#D8CFC0]  bg-[#FAF7F2]  px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#57534E] ">
                      Category
                    </span>
                    <select
                      value={stopForm.category}
                      onChange={(e) =>
                        setStopForm((p) => ({
                          ...p,
                          category: e.target.value as StopCategory,
                        }))
                      }
                      className="w-full rounded-xl border border-[#D8CFC0]  bg-[#FAF7F2]  px-3 py-2 text-sm capitalize focus:border-[#1B4D3E] focus:outline-none"
                    >
                      {STOP_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#57534E] ">
                      Cost (EUR) *
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={stopForm.cost_eur}
                      onChange={(e) =>
                        setStopForm((p) => ({ ...p, cost_eur: e.target.value }))
                      }
                      className="w-full rounded-xl border border-[#D8CFC0]  bg-[#FAF7F2]  px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#57534E] ">
                      Day
                    </span>
                    <select
                      value={stopForm.day_number}
                      onChange={(e) =>
                        setStopForm((p) => ({
                          ...p,
                          day_number: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-xl border border-[#D8CFC0]  bg-[#FAF7F2]  px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                    >
                      {Array.from({ length: durationDays }, (_, i) => i + 1).map(
                        (d) => (
                          <option key={d} value={d}>
                            Day {d}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                </div>

                {/* Location Picker */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-[#57534E] ">
                    Pick Coordinates (Search or Click Map)
                  </span>
                  <LocationPicker
                    lat={stopForm.lat}
                    lng={stopForm.lng}
                    height="220px"
                    onSelect={(loc) =>
                      setStopForm((prev) => ({
                        ...prev,
                        lat: Number(loc.lat.toFixed(5)),
                        lng: Number(loc.lng.toFixed(5)),
                        place_name: prev.place_name || loc.placeName || '',
                        city: loc.city || prev.city,
                      }))
                    }
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-[#78716C]">
                        Latitude
                      </span>
                      <input
                        type="number"
                        step="0.0001"
                        value={stopForm.lat}
                        onChange={(e) =>
                          setStopForm((p) => ({
                            ...p,
                            lat: Number(e.target.value),
                          }))
                        }
                        className="w-full rounded-lg border border-[#D8CFC0]  bg-[#FAF7F2]  px-2.5 py-1.5 text-xs"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-[#78716C]">
                        Longitude
                      </span>
                      <input
                        type="number"
                        step="0.0001"
                        value={stopForm.lng}
                        onChange={(e) =>
                          setStopForm((p) => ({
                            ...p,
                            lng: Number(e.target.value),
                          }))
                        }
                        className="w-full rounded-lg border border-[#D8CFC0]  bg-[#FAF7F2]  px-2.5 py-1.5 text-xs"
                      />
                    </label>
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#57534E] ">
                    Student Hack / Discount Tip
                  </span>
                  <input
                    type="text"
                    value={stopForm.student_hack}
                    onChange={(e) =>
                      setStopForm((p) => ({
                        ...p,
                        student_hack: e.target.value,
                      }))
                    }
                    placeholder="e.g., Flash ISIC card for 50% off rail fare"
                    className="w-full rounded-xl border border-[#D8CFC0]  bg-[#FAF7F2]  px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#57534E] ">
                      Booking / Affiliate URL (optional)
                    </span>
                    <input
                      type="url"
                      value={stopForm.affiliate_url}
                      onChange={(e) =>
                        setStopForm((p) => ({
                          ...p,
                          affiliate_url: e.target.value,
                        }))
                      }
                      placeholder="https://..."
                      className="w-full rounded-xl border border-[#D8CFC0]  bg-[#FAF7F2]  px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#57534E] ">
                      Notes (optional)
                    </span>
                    <input
                      type="text"
                      value={stopForm.notes}
                      onChange={(e) =>
                        setStopForm((p) => ({ ...p, notes: e.target.value }))
                      }
                      placeholder="Best timing or local tip"
                      className="w-full rounded-xl border border-[#D8CFC0]  bg-[#FAF7F2]  px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                    />
                  </label>
                </div>

                {stopFormError ? (
                  <p className="text-xs font-medium text-red-600 ">
                    {stopFormError}
                  </p>
                ) : null}

                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4D3E]  hover:opacity-90 px-4 py-2 text-xs sm:text-sm font-bold text-white transition-opacity cursor-pointer"
                >
                  {editingStopId ? (
                    <>
                      <Check className="h-4 w-4" />
                      Update Stop
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Add Stop to Day {stopForm.day_number}
                    </>
                  )}
                </button>
              </form>
            </section>
          </div>

          {/* Right: Live Map & Budget Preview */}
          <aside className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
            <div className="rounded-2xl border border-[#E5DEC9]  bg-white  p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
                    Recalculated Budget
                  </span>
                  <div className="text-3xl font-black text-[#1C1917] ">
                    {formatEur(liveTotal)}
                  </div>
                </div>
                <span className="rounded-full bg-[#1B4D3E] px-3 py-1 text-xs font-bold text-white">
                  {getTierLabel(liveTier)}
                </span>
              </div>
              <BudgetBar stops={previewStops} showLegend />
            </div>

            <div className="rounded-2xl border border-[#E5DEC9]  bg-white  p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#1C1917] ">
                  Live Map Preview
                </h2>
                <span className="text-xs text-[#78716C]">
                  {previewStops.length} stop{previewStops.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="overflow-hidden rounded-xl border border-[#E5DEC9] ">
                <RouteMap stops={previewStops} height="340px" />
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
