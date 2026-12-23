"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChefHat,
  Check,
  Clock,
  ExternalLink,
  Users,
  Wine,
  Sparkles,
  Flame,
  Sun,
  Timer,
  X,
  ListChecks,
  Pause,
  Play,
  Plus,
  CalendarClock,
  NotebookPen,
} from "lucide-react";
import { KerstraakState, MealId, Recipe } from "@/lib/types";
import { formatScaledAmount, scaleIngredientAmount } from "@/lib/shopping";
import {
  buildMealTimeline,
  getDefaultStartTime,
  TimelineRole,
} from "@/lib/timeline";
import { DishThumb } from "./DishThumb";

interface CookingModeViewProps {
  state: KerstraakState;
  allRecipes: Recipe[];
  currentUser: string;
  initialMealId?: MealId;
  initialSlotId?: string | null;
  onUpdateStartTime?: (mealId: MealId, startTime: string) => void;
  onToggleTimelineStep?: (stepKey: string) => void;
  onUpdateReviewNote?: (recipeId: string, note: string) => void;
}

interface ActiveTimer {
  id: string;
  label: string;
  stepNum: number;
  totalSeconds: number;
  remainingSeconds: number;
  paused: boolean;
  finished: boolean;
}

interface ParsedDuration {
  label: string;
  seconds: number;
}

/** Extract clickable cooking durations from Dutch recipe step text */
function extractDurations(stepText: string): ParsedDuration[] {
  const results: ParsedDuration[] = [];
  const seen = new Set<number>();
  const regex =
    /(\d+(?:[.,]\d+)?)(?:\s*[–-]\s*(\d+(?:[.,]\d+)?))?\s*(min(?:uten|uut)?|sec(?:onden|onde)?|uur|u\b)/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(stepText)) !== null) {
    const first = Number.parseFloat(match[1].replace(",", "."));
    const second = match[2] ? Number.parseFloat(match[2].replace(",", ".")) : null;
    const rawUnit = match[3].toLowerCase();
    const val = second ?? first;
    if (Number.isNaN(val) || val <= 0) continue;

    let seconds = 0;
    let displayUnit = "min";
    if (rawUnit.startsWith("sec")) {
      seconds = Math.round(val);
      displayUnit = "sec";
    } else if (rawUnit.startsWith("uur") || rawUnit === "u") {
      // Skip 12-hour/overnight brine/chill durations for live stove timers
      if (val > 5) continue;
      seconds = Math.round(val * 3600);
      displayUnit = "uur";
    } else {
      seconds = Math.round(val * 60);
      displayUnit = "min";
    }

    if (seconds < 15 || seen.has(seconds)) continue;
    seen.add(seconds);
    const numLabel = Number.isInteger(val) ? String(val) : String(val).replace(".", ",");
    results.push({ label: `${numLabel} ${displayUnit}`, seconds });
  }
  return results.slice(0, 3);
}

function formatCountdown(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function CookingModeView({
  state,
  allRecipes,
  currentUser,
  initialMealId,
  initialSlotId,
  onUpdateStartTime,
  onToggleTimelineStep,
  onUpdateReviewNote,
}: CookingModeViewProps) {
  const [viewMode, setViewMode] = useState<"cook" | "timeline" | "prep">("cook");
  const [timelineFilter, setTimelineFilter] = useState<"all" | TimelineRole>("all");
  const [mealId, setMealId] = useState<MealId>(initialMealId || "kerstavond");
  const [chefFilter, setChefFilter] = useState<string>(
    initialSlotId ? "all" : "mine"
  );
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(
    initialSlotId || null
  );
  const [mobileSection, setMobileSection] = useState<"ing" | "steps" | "info">(
    "steps"
  );
  const [checkedIngs, setCheckedIngs] = useState<Record<string, boolean>>({});
  const [doneSteps, setDoneSteps] = useState<Record<string, boolean>>({});
  const [donePrep, setDonePrep] = useState<Record<string, boolean>>({});

  // #1 Wake Lock state
  const [wakeLockOn, setWakeLockOn] = useState(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  // #2 Active countdown timers
  const [timers, setTimers] = useState<ActiveTimer[]>([]);
  const dishBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Sync if parent jumps directly to a specific meal/slot (#17)
  useEffect(() => {
    if (initialMealId) setMealId(initialMealId);
    if (initialSlotId) {
      setViewMode("cook");
      setChefFilter("all");
      setSelectedSlotId(initialSlotId);
    }
  }, [initialMealId, initialSlotId]);

  // Auto-scroll active dish chip into view in the horizontal carousel
  useEffect(() => {
    const id = selectedSlotId;
    if (!id || viewMode !== "cook") return;
    const el = dishBtnRefs.current[id];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [selectedSlotId, viewMode, mealId]);

  // #1 Wake Lock lifecycle
  useEffect(() => {
    let cancelled = false;
    async function acquire() {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: {
            request: (type: "screen") => Promise<{ release: () => Promise<void> }>;
          };
        };
        if (wakeLockOn && nav.wakeLock) {
          const sentinel = await nav.wakeLock.request("screen");
          if (cancelled) {
            await sentinel.release();
          } else {
            wakeLockRef.current = sentinel;
          }
        }
      } catch {
        // Ignore if unsupported or battery-saver blocks Wake Lock
      }
    }
    if (wakeLockOn) {
      acquire();
    } else if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
    const onVis = () => {
      if (document.visibilityState === "visible" && wakeLockOn) acquire();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [wakeLockOn]);

  // #2 Timer tick
  useEffect(() => {
    if (timers.length === 0) return;
    const interval = setInterval(() => {
      setTimers((prev) =>
        prev.map((t) => {
          if (t.finished || t.paused) return t;
          const next = Math.max(0, t.remainingSeconds - 1);
          return {
            ...t,
            remainingSeconds: next,
            finished: next === 0,
          };
        })
      );
    }, 1000);
    return () => clearInterval(interval);
  }, [timers.length]);

  function startTimer(dishShort: string, stepNum: number, dur: ParsedDuration) {
    const id = `tm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setTimers((prev) => [
      ...prev,
      {
        id,
        label: dishShort,
        stepNum,
        totalSeconds: dur.seconds,
        remainingSeconds: dur.seconds,
        paused: false,
        finished: false,
      },
    ]);
  }

  const recipeMap = useMemo(
    () => new Map(allRecipes.map((r) => [r.id, r])),
    [allRecipes]
  );

  const activeMeal =
    state.meals.find((m) => m.id === mealId) || state.meals[0];

  const cookableSlots = useMemo(() => {
    return activeMeal.slots
      .map((slot) => ({
        slot,
        recipe: slot.recipeId ? recipeMap.get(slot.recipeId) || null : null,
      }))
      .filter(
        (x): x is { slot: (typeof activeMeal.slots)[number]; recipe: Recipe } =>
          Boolean(x.recipe && x.recipe.id !== "kerst-restjes-hergebruik")
      );
  }, [activeMeal, recipeMap]);

  const chefsInMeal = useMemo(() => {
    const s = new Set<string>();
    for (const c of cookableSlots) {
      if (c.slot.assignedChef) s.add(c.slot.assignedChef);
    }
    return Array.from(s);
  }, [cookableSlots]);

  const visibleSlots = useMemo(() => {
    if (chefFilter === "all") return cookableSlots;
    const targetChef = chefFilter === "mine" ? currentUser : chefFilter;
    const matches = cookableSlots.filter(
      (c) =>
        c.slot.assignedChef?.toLowerCase() === targetChef.toLowerCase() ||
        c.slot.assignedChef?.toLowerCase() === "samen"
    );
    return matches.length > 0 ? matches : cookableSlots;
  }, [cookableSlots, chefFilter, currentUser]);

  const activeEntry =
    visibleSlots.find((v) => v.slot.id === selectedSlotId) ||
    visibleSlots[0] ||
    null;

  const hasMineInMeal = cookableSlots.some(
    (c) =>
      c.slot.assignedChef?.toLowerCase() === currentUser.toLowerCase() ||
      c.slot.assignedChef?.toLowerCase() === "samen"
  );

  // #5 Prep-schema items across all meals
  const prepByMeal = useMemo(() => {
    return state.meals
      .map((meal) => {
        const entries = meal.slots
          .map((slot) => {
            const recipe = slot.recipeId ? recipeMap.get(slot.recipeId) : null;
            if (!recipe || !recipe.prepAhead) return null;
            return { slot, recipe };
          })
          .filter(
            (x): x is { slot: (typeof meal.slots)[number]; recipe: Recipe } =>
              Boolean(x)
          );
        return { meal, entries };
      })
      .filter((g) => g.entries.length > 0);
  }, [state.meals, recipeMap]);

  const activePortionScale = activeEntry?.slot.portionScale ?? 1;
  const activeScaledGuests = activeMeal.guests.length * activePortionScale;
  const activeChosenWine = activeEntry?.slot.selectedWine?.trim() || null;

  // #1 & #3 Chronological Timeline + Sommelier schedule for activeMeal
  const activeStartTime =
    activeMeal.dinnerStartTime || getDefaultStartTime(activeMeal.id);
  const timelineEvents = useMemo(
    () => buildMealTimeline(activeMeal, allRecipes, activeStartTime),
    [activeMeal, allRecipes, activeStartTime]
  );
  const visibleTimelineEvents = useMemo(
    () =>
      timelineFilter === "all"
        ? timelineEvents
        : timelineEvents.filter((e) => e.role === timelineFilter),
    [timelineEvents, timelineFilter]
  );

  return (
    <div className="space-y-4">
      {/* #2 & #34 Sticky Active Timers Bar (with Step #, Pause/Resume & +1m) */}
      {timers.length > 0 && (
        <div className="sticky top-[56px] z-30 flex flex-wrap items-center gap-2 rounded-2xl border border-[#7C2332]/30 bg-[#7C2332] px-3 py-2 text-white shadow-md">
          <Timer className="h-4 w-4 text-[#E5C17B] shrink-0" />
          <div className="flex flex-wrap items-center gap-1.5 flex-1">
            {timers.map((t) => (
              <div
                key={t.id}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  t.finished
                    ? "bg-[#E5C17B] text-[#1E1C1A] animate-pulse"
                    : "bg-white/15 text-white"
                }`}
              >
                <span className="truncate max-w-[110px] sm:max-w-[160px]">
                  {t.label}
                </span>
                <span className="rounded bg-black/20 px-1.5 py-0.2 text-[10px]">
                  Stap {t.stepNum}
                </span>
                <span className="font-mono font-bold tabular-nums">
                  {t.finished ? "KLAAR!" : formatCountdown(t.remainingSeconds)}
                </span>
                {!t.finished && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setTimers((prev) =>
                          prev.map((x) =>
                            x.id === t.id ? { ...x, paused: !x.paused } : x
                          )
                        )
                      }
                      aria-label={t.paused ? "Hervat timer" : "Pauzeer timer"}
                      className="rounded-full p-0.5 hover:bg-black/25"
                    >
                      {t.paused ? (
                        <Play className="h-3 w-3" />
                      ) : (
                        <Pause className="h-3 w-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTimers((prev) =>
                          prev.map((x) =>
                            x.id === t.id
                              ? {
                                  ...x,
                                  remainingSeconds: x.remainingSeconds + 60,
                                  finished: false,
                                }
                              : x
                          )
                        )
                      }
                      title="+1 minuut"
                      className="inline-flex items-center rounded-full bg-white/15 px-1.5 py-0.2 text-[10px] hover:bg-white/25"
                    >
                      <Plus className="h-2.5 w-2.5" />1m
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setTimers((prev) => prev.filter((x) => x.id !== t.id))
                  }
                  aria-label="Timer sluiten"
                  className="rounded-full p-0.5 hover:bg-black/25"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* #33 Compact Top Controls Bar */}
      <div className="rounded-2xl border border-[#E5DBC9] bg-white p-3 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-full border border-[#E5DBC9] bg-[#FAF7F2] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("cook")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                  viewMode === "cook"
                    ? "bg-[#1B3A2D] text-white"
                    : "text-[#5A5147] hover:bg-[#EFE8DC]"
                }`}
              >
                <Flame className="h-3.5 w-3.5" /> Koken
              </button>
              <button
                type="button"
                onClick={() => setViewMode("timeline")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                  viewMode === "timeline"
                    ? "bg-[#1B3A2D] text-white"
                    : "text-[#5A5147] hover:bg-[#EFE8DC]"
                }`}
              >
                <CalendarClock className="h-3.5 w-3.5" /> Draaiboek
              </button>
              <button
                type="button"
                onClick={() => setViewMode("prep")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                  viewMode === "prep"
                    ? "bg-[#1B3A2D] text-white"
                    : "text-[#5A5147] hover:bg-[#EFE8DC]"
                }`}
              >
                <ListChecks className="h-3.5 w-3.5" /> Prep
              </button>
            </div>

            {(viewMode === "cook" || viewMode === "timeline") && (
              <div className="inline-flex items-center gap-1.5">
                <select
                  aria-label="Kies maaltijd"
                  value={activeMeal.id}
                  onChange={(e) => {
                    setMealId(e.target.value as MealId);
                    setSelectedSlotId(null);
                  }}
                  className="rounded-full border border-[#DED4C4] bg-[#FAF7F2] px-3 py-1 text-xs font-semibold text-[#1E1C1A] focus:border-[#1B3A2D] focus:outline-none"
                >
                  {state.meals.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.shortTitle || m.title} ({m.guests.length}p)
                    </option>
                  ))}
                </select>

                {viewMode === "cook" && (
                  <label className="inline-flex items-center gap-1 rounded-full border border-[#DED4C4] bg-[#FAF7F2] px-2.5 py-1 text-xs font-medium text-[#5A5147]">
                    <ChefHat className="h-3.5 w-3.5 text-[#7C2332] shrink-0" />
                    <select
                      aria-label="Filter op kok"
                      value={chefFilter}
                      onChange={(e) => {
                        setChefFilter(e.target.value);
                        setSelectedSlotId(null);
                      }}
                      className="bg-transparent text-xs font-semibold text-[#1E1C1A] focus:outline-none"
                    >
                      <option value="mine">Mij ({currentUser})</option>
                      <option value="all">Iedereen ({cookableSlots.length})</option>
                      {chefsInMeal
                        .filter((c) => c !== currentUser && c !== "Samen")
                        .map((chef) => (
                          <option key={chef} value={chef}>
                            {chef}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
              </div>
            )}
          </div>

          {/* #1 Wake Lock toggle */}
          <button
            type="button"
            onClick={() => setWakeLockOn((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              wakeLockOn
                ? "border-[#1B3A2D] bg-[#1B3A2D] text-[#FAF7F2]"
                : "border-[#DED4C4] bg-[#FAF7F2] text-[#5A5147] hover:border-[#1B3A2D]"
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            {wakeLockOn ? "Scherm blijft aan" : "Scherm aan"}
          </button>
        </div>

        {viewMode === "cook" &&
          chefFilter === "mine" &&
          !hasMineInMeal &&
          cookableSlots.length > 0 && (
            <p className="text-[11px] text-[#8C8073]">
              Nog geen gerechten op naam van {currentUser} bij{" "}
              {activeMeal.shortTitle || activeMeal.title} — alle gerechten worden
              getoond.
            </p>
          )}
      </div>

      {/* === #1 & #3 DRAAIBOEK + GASTHEER/SOMMELIER TIJDLIJN === */}
      {viewMode === "timeline" ? (
        <div className="rounded-3xl border border-[#E5DBC9] bg-white shadow-xs overflow-hidden">
          <div className="border-b border-[#EFE8DC] bg-[#FAF7F2] px-4 py-3.5 sm:px-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1E1C1A]">
                Draaiboek · {activeMeal.title}
              </h2>
              <p className="text-xs text-[#6B6156]">
                Automatische tijdslijn voor oven, keuken én gastheer/sommelier.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#DED4C4] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E1C1A]">
                <Clock className="h-3.5 w-3.5 text-[#7C2332]" />
                <span>Aan tafel:</span>
                <input
                  type="time"
                  value={activeStartTime}
                  onChange={(e) =>
                    onUpdateStartTime?.(activeMeal.id, e.target.value)
                  }
                  className="font-mono text-xs font-bold text-[#1B3A2D] focus:outline-none cursor-pointer"
                />
              </label>
              <div className="inline-flex items-center gap-1 rounded-full border border-[#E5DBC9] bg-white p-0.5 text-[11px] font-semibold">
                {(
                  [
                    { id: "all", label: "Alles" },
                    { id: "kitchen", label: "🔥 Keuken & Oven" },
                    { id: "host", label: "🍷 Gastheer & Wijn" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTimelineFilter(f.id)}
                    className={`rounded-full px-2.5 py-1 transition-colors ${
                      timelineFilter === f.id
                        ? "bg-[#1B3A2D] text-white"
                        : "text-[#5A5147] hover:bg-[#FAF7F2]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <ul className="divide-y divide-[#F3EDE2]">
            {visibleTimelineEvents.map((ev) => {
              const done = Boolean(state.completedTimelineSteps?.[ev.id]);
              return (
                <li
                  key={ev.id}
                  className={`flex items-start gap-3 px-4 py-3 sm:px-6 transition-colors ${
                    done ? "bg-[#FAF7F2]/70 opacity-60" : "hover:bg-[#FAF7F2]/40"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleTimelineStep?.(ev.id)}
                    aria-label={`Vink ${ev.title} af`}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      done
                        ? "border-[#1B3A2D] bg-[#1B3A2D] text-white"
                        : "border-[#CFC4B2] bg-white hover:border-[#1B3A2D]"
                    }`}
                  >
                    {done && <Check className="h-3.5 w-3.5" />}
                  </button>

                  <span
                    className={`shrink-0 rounded-lg px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                      ev.offsetMinutes === 0
                        ? "bg-[#7C2332] text-white"
                        : ev.role === "host"
                        ? "bg-[#7C2332]/10 text-[#7C2332]"
                        : "bg-[#1B3A2D]/10 text-[#1B3A2D]"
                    }`}
                  >
                    {ev.timeLabel}
                  </span>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`text-sm font-semibold ${
                          done
                            ? "line-through text-[#8C8073]"
                            : "text-[#1E1C1A]"
                        }`}
                      >
                        {ev.title}
                      </span>
                      {ev.ovenTemp && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.2 text-[10px] font-bold text-amber-900">
                          🔥 {ev.ovenTemp}
                        </span>
                      )}
                      {ev.ovenConflict && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.2 text-[10px] font-bold text-rose-800">
                          ⚠️ {ev.ovenConflict}
                        </span>
                      )}
                      {ev.chef && (
                        <span className="rounded-full bg-[#1B3A2D]/10 px-2 py-0.2 text-[10px] font-semibold text-[#1B3A2D]">
                          {ev.chef}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5A5147]">{ev.detail}</p>
                  </div>

                  {ev.slotId && (
                    <button
                      type="button"
                      onClick={() => {
                        setChefFilter("all");
                        setSelectedSlotId(ev.slotId!);
                        setViewMode("cook");
                      }}
                      className="shrink-0 rounded-lg border border-[#DED4C4] bg-[#FAF7F2] px-2.5 py-1 text-[11px] font-semibold text-[#1B3A2D] hover:bg-[#1B3A2D] hover:text-white transition-colors"
                    >
                      Recept →
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : viewMode === "prep" ? (
        <div className="space-y-4">
          {prepByMeal.map(({ meal, entries }) => (
            <div
              key={meal.id}
              className="rounded-2xl border border-[#E5DBC9] bg-white overflow-hidden shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#EFE8DC] bg-[#FAF7F2] px-4 py-3">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#1E1C1A]">
                    {meal.title}
                  </h3>
                  <p className="text-xs text-[#7A6F63]">
                    {meal.dateLabel} · {meal.guests.length} gasten
                  </p>
                </div>
                <span className="rounded-full bg-[#1B3A2D]/10 px-2.5 py-0.5 text-xs font-semibold text-[#1B3A2D]">
                  {entries.length}{" "}
                  {entries.length === 1 ? "voorbereiding" : "voorbereidingen"}
                </span>
              </div>
              <ul className="divide-y divide-[#F3EDE2]">
                {entries.map(({ slot, recipe }) => {
                  const key = `prep-${meal.id}-${slot.id}`;
                  const done = Boolean(donePrep[key]);
                  return (
                    <li key={key} className="p-4">
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setDonePrep((prev) => ({
                              ...prev,
                              [key]: !prev[key],
                            }))
                          }
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                            done
                              ? "border-[#1B3A2D] bg-[#1B3A2D] text-white"
                              : "border-[#CFC4B2] bg-white hover:border-[#1B3A2D]"
                          }`}
                        >
                          {done && <Check className="h-3.5 w-3.5" />}
                        </button>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#7C2332]">
                              {slot.label}
                            </span>
                            {slot.assignedChef && (
                              <span className="rounded-full bg-[#1B3A2D]/10 px-2 py-0.5 text-[10px] font-semibold text-[#1B3A2D]">
                                {slot.assignedChef}
                              </span>
                            )}
                            {slot.portionScale && slot.portionScale !== 1 && (
                              <span className="rounded-full bg-[#B88A38]/15 px-2 py-0.5 text-[10px] font-semibold text-[#7E5A14]">
                                {slot.portionScale}× portie
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setMealId(meal.id);
                              setChefFilter("all");
                              setSelectedSlotId(slot.id);
                              setViewMode("cook");
                            }}
                            className={`text-left font-serif text-base font-semibold hover:text-[#1B3A2D] ${
                              done
                                ? "line-through text-[#8C8073]"
                                : "text-[#1E1C1A]"
                            }`}
                          >
                            {recipe.name}
                          </button>
                          <p
                            className={`text-xs leading-relaxed ${
                              done ? "text-[#9B9083]" : "text-[#4A423A]"
                            }`}
                          >
                            <Clock className="inline h-3.5 w-3.5 text-[#8A692C] mr-1 -mt-0.5" />
                            {recipe.prepAhead}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      ) : visibleSlots.length > 0 ? (
        <>
          {/* Quick-Switch Dish Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {visibleSlots.map(({ slot, recipe }) => {
              const active = activeEntry?.slot.id === slot.id;
              return (
                <button
                  key={slot.id}
                  ref={(el) => {
                    dishBtnRefs.current[slot.id] = el;
                  }}
                  type="button"
                  onClick={() => setSelectedSlotId(slot.id)}
                  className={`shrink-0 rounded-2xl border px-3.5 py-2 text-left transition-all ${
                    active
                      ? "border-[#1B3A2D] bg-[#1B3A2D] text-[#FAF7F2] shadow-sm"
                      : "border-[#E5DBC9] bg-white text-[#1E1C1A] hover:border-[#1B3A2D]/50"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider opacity-80">
                    <span>{slot.label}</span>
                    {slot.assignedChef && <span>· {slot.assignedChef}</span>}
                    {slot.portionScale && slot.portionScale !== 1 && (
                      <span>· {slot.portionScale}×</span>
                    )}
                  </div>
                  <div className="font-serif text-sm font-semibold mt-0.5 max-w-[220px] truncate">
                    {recipe.name}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Kitchen Recipe Sheet (#28 overflow-clip so sticky mini-tabs actually stick!) */}
          {activeEntry && (
            <div className="rounded-3xl border border-[#E5DBC9] bg-white shadow-xs overflow-clip">
              <div className="border-b border-[#EFE8DC] bg-[#FAF7F2] px-4 py-4 sm:px-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {activeEntry.recipe.imageUrl && (
                      <DishThumb
                        src={activeEntry.recipe.imageUrl}
                        alt={activeEntry.recipe.name}
                        className="h-14 w-18 sm:h-20 sm:w-28 shrink-0 rounded-xl border border-[#E5DBC9]"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#7C2332] font-semibold">
                        <span>{activeEntry.slot.label}</span>
                        {activeEntry.slot.assignedChef && (
                          <span className="rounded-full bg-[#1B3A2D]/10 px-2.5 py-0.5 text-[#1B3A2D]">
                            Kok: {activeEntry.slot.assignedChef}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#DED4C4] px-2.5 py-0.5 text-[#4A423A]">
                          <Users className="h-3 w-3" /> {activeMeal.guests.length}p
                        </span>
                        {/* #7 Portion Scale badge */}
                        {activePortionScale !== 1 && (
                          <span className="rounded-full bg-[#B88A38]/20 px-2.5 py-0.5 font-semibold text-[#7E5A14]">
                            {activePortionScale}× gang-portie
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1.5 font-serif text-xl sm:text-2xl font-semibold text-[#1E1C1A]">
                        {activeEntry.recipe.name}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#6B6156]">
                        <span>{activeEntry.recipe.chefSource}</span>
                        {activeEntry.recipe.sourceUrl && (
                          <a
                            href={activeEntry.recipe.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#1B3A2D] hover:text-[#7C2332] underline underline-offset-2"
                          >
                            Origineel recept / Video{" "}
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* #15 & #24 Chosen wine prominently displayed on desktop (on mobile it lives in Wijn & Tip tab!) */}
                  <div
                    className={`hidden md:block rounded-xl border px-3 py-2 text-xs ${
                      activeChosenWine
                        ? "border-[#7C2332]/40 bg-[#7C2332] text-white shadow-xs"
                        : "border-[#7C2332]/20 bg-[#7C2332]/[0.05] text-[#7C2332]"
                    }`}
                  >
                    <span className="font-semibold flex items-center gap-1.5">
                      <Wine className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {activeChosenWine ||
                          activeEntry.recipe.winePairing.primary}
                      </span>
                    </span>
                    <span className="block text-[10px] opacity-85 mt-0.5">
                      {activeChosenWine
                        ? `✓ Gekozen fles${
                            activeEntry.slot.wineBottles
                              ? ` · ${activeEntry.slot.wineBottles} ${
                                  activeEntry.slot.wineBottles === 1
                                    ? "fles"
                                    : "flessen"
                                }`
                              : ""
                          }`
                        : "Sommelier-suggestie"}
                    </span>
                  </div>
                </div>

                {/* Desktop Prep & Chef Tip */}
                <div className="hidden md:grid mt-3 gap-2 sm:grid-cols-2 text-xs">
                  {activeEntry.recipe.prepAhead && (
                    <div className="rounded-xl bg-white border border-[#E5DBC9] px-3.5 py-2.5 text-[#4A423A]">
                      <span className="font-semibold text-[#8A692C] inline-flex items-center gap-1 mr-1.5">
                        <Clock className="h-3.5 w-3.5" /> Voorbereiding:
                      </span>
                      {activeEntry.recipe.prepAhead}
                    </div>
                  )}
                  <div className="rounded-xl bg-white border border-[#E5DBC9] px-3.5 py-2.5 text-[#4A423A]">
                    <span className="font-semibold text-[#1B3A2D] inline-flex items-center gap-1 mr-1.5">
                      <Sparkles className="h-3.5 w-3.5" /> Tip:
                    </span>
                    {activeEntry.recipe.chefTip}
                  </div>
                </div>

                {/* #5 Kerstraak '27 Note (desktop) */}
                {onUpdateReviewNote && (
                  <div className="hidden md:flex items-center gap-2 mt-2.5 rounded-xl border border-[#E5DBC9] bg-white px-3 py-1.5 text-xs">
                    <NotebookPen className="h-3.5 w-3.5 text-[#8A692C] shrink-0" />
                    <input
                      type="text"
                      value={state.reviewNotes?.[activeEntry.recipe.id] || ""}
                      onChange={(e) =>
                        onUpdateReviewNote(activeEntry.recipe.id, e.target.value)
                      }
                      placeholder="Notitie voor Kerstraak '27 (bijv. 5 min korter, perfecte portie, top wijn)..."
                      className="flex-1 bg-transparent text-xs text-[#1E1C1A] placeholder-[#9B9083] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* #6 Sticky Mobile Mini-Tabs (drops cleanly below active timer bar so it is NEVER occluded!) */}
              <div
                className={`md:hidden sticky z-20 border-b border-[#EFE8DC] bg-[#FAF7F2]/95 px-3 py-2 backdrop-blur-md transition-[top] ${
                  timers.length > 0 ? "top-[106px]" : "top-[54px]"
                }`}
              >
                <div className="grid grid-cols-3 rounded-xl bg-[#EFE8DC] p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setMobileSection("ing")}
                    className={`rounded-lg py-1.5 transition-colors ${
                      mobileSection === "ing"
                        ? "bg-white text-[#1B3A2D] shadow-xs"
                        : "text-[#6B6156]"
                    }`}
                  >
                    Ingrediënten ({activeEntry.recipe.ingredients.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileSection("steps")}
                    className={`rounded-lg py-1.5 transition-colors ${
                      mobileSection === "steps"
                        ? "bg-white text-[#1B3A2D] shadow-xs"
                        : "text-[#6B6156]"
                    }`}
                  >
                    Stappen ({activeEntry.recipe.steps.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileSection("info")}
                    className={`rounded-lg py-1.5 transition-colors ${
                      mobileSection === "info"
                        ? "bg-white text-[#1B3A2D] shadow-xs"
                        : "text-[#6B6156]"
                    }`}
                  >
                    Wijn &amp; Tip
                  </button>
                </div>
              </div>

              {/* Mobile Wijn & Tip panel */}
              {mobileSection === "info" && (
                <div className="md:hidden p-4 space-y-3 text-xs">
                  <div className="rounded-xl border border-[#7C2332]/25 bg-[#7C2332]/[0.05] p-3.5 space-y-1">
                    <div className="font-semibold text-[#7C2332] flex items-center gap-1.5">
                      <Wine className="h-4 w-4" />
                      {activeChosenWine
                        ? `Gekozen wijn: ${activeChosenWine}`
                        : `Suggestie: ${activeEntry.recipe.winePairing.primary}`}
                    </div>
                    {activeEntry.recipe.winePairing.notes && (
                      <p className="text-[#4A423A]">
                        {activeEntry.recipe.winePairing.notes}
                      </p>
                    )}
                  </div>
                  {activeEntry.recipe.prepAhead && (
                    <div className="rounded-xl border border-[#E5DBC9] bg-[#FAF7F2] p-3.5 text-[#4A423A]">
                      <div className="font-semibold text-[#8A692C] flex items-center gap-1 mb-1">
                        <Clock className="h-3.5 w-3.5" /> Voorbereiding
                      </div>
                      {activeEntry.recipe.prepAhead}
                    </div>
                  )}
                  <div className="rounded-xl border border-[#E5DBC9] bg-[#FAF7F2] p-3.5 text-[#4A423A]">
                    <div className="font-semibold text-[#1B3A2D] flex items-center gap-1 mb-1">
                      <Sparkles className="h-3.5 w-3.5" /> Chef-tip
                    </div>
                    {activeEntry.recipe.chefTip}
                  </div>
                  {onUpdateReviewNote && (
                    <div className="rounded-xl border border-[#E5DBC9] bg-white p-3 space-y-1.5">
                      <label className="font-semibold text-[#8A692C] flex items-center gap-1 text-xs">
                        <NotebookPen className="h-3.5 w-3.5" /> Notitie voor Kerstraak &rsquo;27
                      </label>
                      <textarea
                        rows={2}
                        value={state.reviewNotes?.[activeEntry.recipe.id] || ""}
                        onChange={(e) =>
                          onUpdateReviewNote(
                            activeEntry.recipe.id,
                            e.target.value
                          )
                        }
                        placeholder="Wat viel op? (bijv. portie, baktijd, wijnmatch...)"
                        className="w-full rounded-lg border border-[#DED4C4] bg-[#FAF7F2] px-2.5 py-1.5 text-xs text-[#1E1C1A] focus:border-[#1B3A2D] focus:bg-white focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Two-column Kitchen Layout (desktop) / Tabbed (mobile) */}
              <div className="grid md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-[#EFE8DC]">
                {/* Mise-en-place Ingredients */}
                <div
                  className={`md:col-span-2 p-4 sm:p-6 ${
                    mobileSection === "ing" ? "block" : "hidden md:block"
                  }`}
                >
                  <h3 className="font-serif text-lg font-semibold text-[#1E1C1A] mb-3">
                    Mise-en-place ({activeMeal.guests.length}p
                    {activePortionScale !== 1
                      ? ` · ${activePortionScale}×`
                      : ""}
                    )
                  </h3>
                  <ul className="space-y-2">
                    {activeEntry.recipe.ingredients.map((ing, idx) => {
                      const key = `${activeEntry.slot.id}-ing-${idx}`;
                      const done = Boolean(checkedIngs[key]);
                      const scaled = scaleIngredientAmount(
                        ing.amount,
                        activeEntry.recipe.servings,
                        activeScaledGuests
                      );
                      return (
                        <li key={key}>
                          <button
                            type="button"
                            onClick={() =>
                              setCheckedIngs((prev) => ({
                                ...prev,
                                [key]: !prev[key],
                              }))
                            }
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2.5 text-left text-sm transition-colors ${
                              done
                                ? "bg-[#FAF7F2] text-[#9B9083] line-through"
                                : "hover:bg-[#FAF7F2] text-[#1E1C1A]"
                            }`}
                          >
                            <span className="flex items-start gap-2.5 min-w-0">
                              <span
                                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                                  done
                                    ? "bg-[#1B3A2D] border-[#1B3A2D] text-white"
                                    : "border-[#CFC4B2] bg-white"
                                }`}
                              >
                                {done && <Check className="h-3.5 w-3.5" />}
                              </span>
                              <span className="leading-snug break-words">
                                {ing.item}
                              </span>
                            </span>
                            <span className="shrink-0 font-mono text-xs font-semibold text-[#1B3A2D] bg-[#F3EDE2] px-2 py-0.5 rounded">
                              {formatScaledAmount(scaled, ing.unit)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Steps + #2 Clickable Timers */}
                <div
                  className={`md:col-span-3 p-4 sm:p-6 ${
                    mobileSection === "steps" ? "block" : "hidden md:block"
                  }`}
                >
                  <h3 className="font-serif text-lg font-semibold text-[#1E1C1A] mb-3 flex items-center gap-2">
                    <Flame className="h-4.5 w-4.5 text-[#7C2332]" />
                    Bereiding (tik om af te vinken)
                  </h3>
                  <ol className="space-y-3">
                    {activeEntry.recipe.steps.map((step, i) => {
                      const key = `${activeEntry.slot.id}-step-${i}`;
                      const done = Boolean(doneSteps[key]);
                      const durations = extractDurations(step);
                      return (
                        <li
                          key={key}
                          className={`rounded-2xl border p-3.5 transition-all ${
                            done
                              ? "border-[#EFE8DC] bg-[#FAF7F2] text-[#9B9083]"
                              : "border-[#E5DBC9] bg-white text-[#1E1C1A] hover:border-[#1B3A2D]/40"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setDoneSteps((prev) => ({
                                ...prev,
                                [key]: !prev[key],
                              }))
                            }
                            className={`flex w-full items-start gap-3 text-left text-sm sm:text-base leading-relaxed ${
                              done ? "line-through" : ""
                            }`}
                          >
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold mt-0.5 ${
                                done
                                  ? "bg-emerald-700 text-white"
                                  : "bg-[#1B3A2D] text-white"
                              }`}
                            >
                              {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                            </span>
                            <span>{step}</span>
                          </button>
                          {durations.length > 0 && !done && (
                            <div className="mt-2.5 ml-9 flex flex-wrap gap-1.5">
                              {durations.map((dur) => (
                                <button
                                  key={dur.seconds}
                                  type="button"
                                  onClick={() =>
                                    startTimer(
                                      activeEntry.recipe.name.slice(0, 22),
                                      i + 1,
                                      dur
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-full border border-[#1B3A2D]/30 bg-[#FAF7F2] px-3 py-1 text-xs font-semibold text-[#1B3A2D] hover:bg-[#1B3A2D] hover:text-white transition-colors"
                                >
                                  <Timer className="h-3.5 w-3.5" /> Start{" "}
                                  {dur.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#D8CCB8] bg-white p-10 text-center text-sm text-[#7A6F63]">
          Nog geen gerechten ingepland voor <strong>{activeMeal.title}</strong>.
          Kies eerst gerechten in het <strong>Menu</strong>-overzicht!
        </div>
      )}
    </div>
  );
}
