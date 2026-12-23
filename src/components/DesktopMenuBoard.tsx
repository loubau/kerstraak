"use client";

import React, { useMemo, useState } from "react";
import {
  GripVertical,
  Search,
  Pin,
  ThumbsUp,
  Users,
  ChefHat,
  Pencil,
  X,
  Plus,
  Wine,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import {
  CourseSlot,
  CourseType,
  KerstraakState,
  MealId,
  MealPlan,
  Recipe,
} from "@/lib/types";
import { COURSE_LABELS } from "@/data/recipes";
import { DishThumb } from "./DishThumb";
import { AddDishModal } from "./AddDishModal";

interface DesktopMenuBoardProps {
  state: KerstraakState;
  allRecipes: Recipe[];
  currentUser: string;
  onAddSuggestion: (recipe: Recipe) => void;
  onDropRecipeToSlot: (mealId: MealId, slotId: string, recipeId: string) => void;
  onMoveOrSwapSlot: (
    fromMealId: MealId,
    fromSlotId: string,
    toMealId: MealId,
    toSlotId: string
  ) => void;
  onClearSlot: (mealId: MealId, slotId: string) => void;
  onToggleGuest: (mealId: MealId, guestName: string) => void;
  onOpenSlotEdit: (mealId: MealId, slotId: string) => void;
  onInspectRecipe: (recipe: Recipe, guestCount: number, mealTitle?: string) => void;
  onAddSlotToMeal: (mealId: MealId, label: string, allowedCourses: CourseType[]) => void;
  onReorderSlot: (mealId: MealId, slotId: string, direction: -1 | 1) => void;
}

const QUICK_SLOT_TYPES: { label: string; courses: CourseType[] }[] = [
  { label: "Amuse / Hapje", courses: ["amuse", "hapje"] },
  { label: "Voor / Soep", courses: ["voor", "soep"] },
  { label: "Tussengerecht", courses: ["tussen", "voor"] },
  { label: "Spoom", courses: ["spoom"] },
  { label: "Hoofdgerecht", courses: ["hoofd"] },
  { label: "Bijgerecht", courses: ["bij"] },
  { label: "Ontbijt / Brunch", courses: ["ontbijt"] },
  { label: "Dessert", courses: ["na"] },
  { label: "Vrij (Buffet)", courses: ["hoofd", "tussen", "bij", "voor", "hapje", "na"] },
];

type DragPayload =
  | { kind: "palette"; recipeId: string }
  | { kind: "slot"; mealId: MealId; slotId: string; recipeId: string };

export function DesktopMenuBoard({
  state,
  allRecipes,
  currentUser,
  onAddSuggestion,
  onDropRecipeToSlot,
  onMoveOrSwapSlot,
  onClearSlot,
  onToggleGuest,
  onOpenSlotEdit,
  onInspectRecipe,
  onAddSlotToMeal,
  onReorderSlot,
}: DesktopMenuBoardProps) {
  const [query, setQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState<CourseType | "all">("all");
  const [dragged, setDragged] = useState<DragPayload | null>(null);
  const [hoverTarget, setHoverTarget] = useState<string | null>(null);
  const [expandedGuestsMealId, setExpandedGuestsMealId] = useState<MealId | null>(
    null
  );
  const [addingSlotMealId, setAddingSlotMealId] = useState<MealId | null>(null);
  const [showAddDishModal, setShowAddDishModal] = useState(false);

  const recipeMap = useMemo(
    () => new Map(allRecipes.map((r) => [r.id, r])),
    [allRecipes]
  );
  const fixedSet = useMemo(
    () => new Set(state.fixedRecipeIds || []),
    [state.fixedRecipeIds]
  );

  // Track which recipes are already placed on the board (meal short titles)
  const placedMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const m of state.meals) {
      for (const s of m.slots) {
        if (!s.recipeId) continue;
        const label = m.shortTitle || m.title;
        const prev = map.get(s.recipeId) || [];
        if (!prev.includes(label)) {
          map.set(s.recipeId, [...prev, label]);
        }
      }
    }
    return map;
  }, [state.meals]);

  const MULTI_USE_IDS = new Set(["ies-knospuree", "kerst-restjes-hergebruik"]);

  // Split palette into:
  // 1. Vast & Geliked (nog niet op bord, of herbruikbaar zoals knospuree)
  // 2. Overige gerechten (nog niet op bord)
  // 3. Al op het bord (grayed out met badge op welke dag)
  const { likedAndFixed, otherRecipes, alreadyPlaced } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchesFilter = (r: Recipe) => {
      if (courseFilter !== "all" && !r.courses.includes(courseFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.chefSource.toLowerCase().includes(q) ||
        r.styleTags.some((t) => t.toLowerCase().includes(q))
      );
    };

    const top: { recipe: Recipe; ups: number; isFixed: boolean; placedOn: string[] }[] = [];
    const rest: { recipe: Recipe; ups: number; isFixed: boolean; placedOn: string[] }[] = [];
    const placed: { recipe: Recipe; ups: number; isFixed: boolean; placedOn: string[] }[] = [];

    for (const r of allRecipes) {
      if (!matchesFilter(r)) continue;
      const rv = state.votes?.[r.id] || {};
      const ups = Object.values(rv).filter((v) => v === 1).length;
      const isFixed = fixedSet.has(r.id);
      const placedOn = placedMap.get(r.id) || [];
      const isMultiUse = MULTI_USE_IDS.has(r.id);

      if (placedOn.length > 0 && !isMultiUse) {
        placed.push({ recipe: r, ups, isFixed, placedOn });
      } else if (isFixed || ups > 0 || r.isUserSuggestion) {
        top.push({ recipe: r, ups, isFixed, placedOn });
      } else {
        rest.push({ recipe: r, ups, isFixed, placedOn });
      }
    }

    top.sort((a, b) => {
      if (a.isFixed !== b.isFixed) return a.isFixed ? -1 : 1;
      return b.ups - a.ups;
    });

    return { likedAndFixed: top, otherRecipes: rest, alreadyPlaced: placed };
  }, [allRecipes, state.votes, fixedSet, placedMap, query, courseFilter]);

  function startPaletteDrag(e: React.DragEvent, recipeId: string) {
    const payload: DragPayload = { kind: "palette", recipeId };
    setDragged(payload);
    e.dataTransfer.setData("application/json", JSON.stringify(payload));
    e.dataTransfer.effectAllowed = "copyMove";
  }

  function startSlotDrag(
    e: React.DragEvent,
    mealId: MealId,
    slotId: string,
    recipeId: string
  ) {
    const payload: DragPayload = { kind: "slot", mealId, slotId, recipeId };
    setDragged(payload);
    e.dataTransfer.setData("application/json", JSON.stringify(payload));
    e.dataTransfer.effectAllowed = "move";
  }

  function handleSlotDrop(
    e: React.DragEvent,
    targetMeal: MealPlan,
    targetSlot: CourseSlot
  ) {
    e.preventDefault();
    setHoverTarget(null);
    let payload = dragged;
    if (!payload) {
      try {
        payload = JSON.parse(
          e.dataTransfer.getData("application/json")
        ) as DragPayload;
      } catch {
        return;
      }
    }
    setDragged(null);
    if (!payload) return;

    if (payload.kind === "palette") {
      onDropRecipeToSlot(targetMeal.id, targetSlot.id, payload.recipeId);
    } else if (
      payload.kind === "slot" &&
      (payload.mealId !== targetMeal.id || payload.slotId !== targetSlot.id)
    ) {
      onMoveOrSwapSlot(
        payload.mealId,
        payload.slotId,
        targetMeal.id,
        targetSlot.id
      );
    }
  }

  function draggedFitsSlot(slot: CourseSlot): boolean {
    if (!dragged) return true;
    const r = recipeMap.get(dragged.recipeId);
    if (!r) return true;
    return r.courses.some((c) => slot.allowedCourses.includes(c));
  }

  return (
    <div className="flex gap-4 items-start">
      {/* LEFT PALETTE COLUMN: Fixed & Liked on top, Rest below */}
      <aside className="w-72 shrink-0 sticky top-[68px] max-h-[calc(100vh-88px)] flex flex-col rounded-2xl border border-[#E5DBC9] bg-white shadow-xs overflow-hidden">
        <div className="border-b border-[#EFE8DC] bg-[#FAF7F2] p-3 space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-serif text-sm font-semibold text-[#1E1C1A]">
              Sleep naar een gang
            </span>
            <button
              type="button"
              onClick={() => setShowAddDishModal(true)}
              className="inline-flex items-center gap-1 rounded-full bg-[#1B3A2D] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[#142D22] transition-colors shrink-0"
            >
              <Plus className="h-3 w-3" /> Nieuw gerecht
            </button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C8073]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter gerechten..."
              className="w-full rounded-lg border border-[#DED4C4] bg-white py-1.5 pl-8 pr-2.5 text-xs focus:border-[#1B3A2D] focus:outline-none"
            />
          </div>
          <select
            value={courseFilter}
            onChange={(e) =>
              setCourseFilter(e.target.value as CourseType | "all")
            }
            className="w-full rounded-lg border border-[#DED4C4] bg-white px-2.5 py-1 text-xs text-[#4A423A] focus:outline-none"
          >
            <option value="all">Alle gangen</option>
            {(Object.keys(COURSE_LABELS) as CourseType[]).map((c) => (
              <option key={c} value={c}>
                {COURSE_LABELS[c]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#F3EDE2]">
          {/* Section 1: Fixed & Liked (still to place, or multi-use like Knospuree) */}
          {likedAndFixed.length > 0 && (
            <div className="p-2.5 space-y-1.5 bg-[#FFFDF8]">
              <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#7E5A14] flex items-center gap-1">
                <Pin className="h-3 w-3" /> Vast &amp; Geliked ({likedAndFixed.length})
              </div>
              {likedAndFixed.map(({ recipe, ups, isFixed, placedOn }) => (
                <PaletteCard
                  key={recipe.id}
                  recipe={recipe}
                  ups={ups}
                  isFixed={isFixed}
                  placedOn={placedOn}
                  tentativeLabel={
                    state.tentativeDays?.[recipe.id]
                      ? state.meals.find(
                          (m) => m.id === state.tentativeDays?.[recipe.id]
                        )?.shortTitle
                      : undefined
                  }
                  onDragStart={(e) => startPaletteDrag(e, recipe.id)}
                  onDragEnd={() => {
                    setDragged(null);
                    setHoverTarget(null);
                  }}
                  onClick={() => onInspectRecipe(recipe, recipe.servings)}
                />
              ))}
            </div>
          )}

          {/* Section 1b: Already placed on the board (grayed out) */}
          {alreadyPlaced.length > 0 && (
            <div className="p-2.5 space-y-1.5 bg-[#FAF7F2]/60">
              <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#8C8073]">
                ✓ Al op het bord ({alreadyPlaced.length})
              </div>
              {alreadyPlaced.map(({ recipe, ups, isFixed, placedOn }) => (
                <PaletteCard
                  key={recipe.id}
                  recipe={recipe}
                  ups={ups}
                  isFixed={isFixed}
                  placedOn={placedOn}
                  dimmed
                  onDragStart={(e) => startPaletteDrag(e, recipe.id)}
                  onDragEnd={() => {
                    setDragged(null);
                    setHoverTarget(null);
                  }}
                  onClick={() => onInspectRecipe(recipe, recipe.servings)}
                />
              ))}
            </div>
          )}

          {/* Section 2: Rest */}
          <div className="p-2.5 space-y-1.5">
            <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#8C8073]">
              Overige gerechten ({otherRecipes.length})
            </div>
            {otherRecipes.map(({ recipe, ups, isFixed, placedOn }) => (
              <PaletteCard
                key={recipe.id}
                recipe={recipe}
                ups={ups}
                isFixed={isFixed}
                placedOn={placedOn}
                onDragStart={(e) => startPaletteDrag(e, recipe.id)}
                onDragEnd={() => {
                  setDragged(null);
                  setHoverTarget(null);
                }}
                onClick={() => onInspectRecipe(recipe, recipe.servings)}
              />
            ))}
          </div>
        </div>
      </aside>

      {/* RIGHT AREA: 3 Day Columns (Brunches stacked above Dinners — zero horizontal scroll!) */}
      <div className="flex-1 min-w-0 grid grid-cols-3 gap-3 items-start">
        {(
          [
            { dayLabel: "24 dec", mealIds: ["kerstavond"] as MealId[] },
            {
              dayLabel: "25 dec",
              mealIds: ["kerstdag1_brunch", "kerstdag1_diner"] as MealId[],
            },
            {
              dayLabel: "26 dec",
              mealIds: ["kerstdag2_ontbijt", "kerstdag2_diner"] as MealId[],
            },
          ] as const
        ).map((col) => (
          <div key={col.dayLabel} className="space-y-3 min-w-0">
            {col.mealIds
              .map((mid) => state.meals.find((m) => m.id === mid))
              .filter((m): m is MealPlan => Boolean(m))
              .map((meal) => {
                const guestsExpanded = expandedGuestsMealId === meal.id;
                return (
                  <div
                    key={meal.id}
                    className="w-full rounded-2xl border border-[#E5DBC9] bg-white shadow-xs flex flex-col overflow-hidden"
                  >
                    {/* Meal Column Header */}
                    <div className="border-b border-[#EFE8DC] bg-[#FAF7F2] px-3.5 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#7C2332]">
                            {meal.dateLabel}
                          </span>
                          <h3 className="font-serif text-base font-semibold text-[#1E1C1A] leading-tight truncate">
                            {meal.title}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedGuestsMealId(
                              guestsExpanded ? null : meal.id
                            )
                          }
                          title="Klik om gasten aan te passen"
                          className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#1B3A2D]/10 px-2 py-0.5 text-[11px] font-semibold text-[#1B3A2D] hover:bg-[#1B3A2D] hover:text-white transition-colors"
                        >
                          <Users className="h-3 w-3" /> {meal.guests.length}p
                        </button>
                      </div>

                      {guestsExpanded && (
                        <div className="mt-2 flex flex-wrap gap-1 border-t border-[#EAE1D2] pt-2">
                          {state.allGuests.map((g) => {
                            const attending = meal.guests.includes(g);
                            return (
                              <button
                                key={g}
                                type="button"
                                onClick={() => onToggleGuest(meal.id, g)}
                                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                  attending
                                    ? "bg-[#1B3A2D] text-white"
                                    : "bg-white border border-[#DED4C4] text-[#8C8073]"
                                }`}
                              >
                                {g}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Slots */}
                    <div className="p-2.5 space-y-2 flex-1">
                      {meal.slots.map((slot, slotIdx) => {
                        const recipe = slot.recipeId
                          ? recipeMap.get(slot.recipeId) || null
                          : null;
                        const dropKey = `${meal.id}::${slot.id}`;
                        const isHover = hoverTarget === dropKey;
                        const fits = draggedFitsSlot(slot);

                        return (
                          <div
                            key={slot.id}
                            onDragOver={(e) => {
                              e.preventDefault();
                              if (hoverTarget !== dropKey)
                                setHoverTarget(dropKey);
                            }}
                            onDragLeave={() => {
                              if (hoverTarget === dropKey) setHoverTarget(null);
                            }}
                            onDrop={(e) => handleSlotDrop(e, meal, slot)}
                            draggable={Boolean(recipe)}
                            onDragStart={(e) => {
                              if (recipe) {
                                startSlotDrag(e, meal.id, slot.id, recipe.id);
                              }
                            }}
                            onDragEnd={() => {
                              setDragged(null);
                              setHoverTarget(null);
                            }}
                            className={`rounded-xl border p-2 transition-all ${
                              isHover
                                ? fits
                                  ? "border-emerald-500 bg-emerald-50/80 ring-2 ring-emerald-400/30"
                                  : "border-amber-400 bg-amber-50/70 ring-2 ring-amber-300/30"
                                : recipe
                                ? "border-[#E5DBC9] bg-[#FAF7F2]/60 hover:border-[#1B3A2D]/40 cursor-grab active:cursor-grabbing"
                                : "border-dashed border-[#D8CCB8] bg-white hover:border-[#1B3A2D]/50"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#7C2332] truncate">
                                {slot.label}
                              </span>
                              <div className="flex items-center gap-0.5 shrink-0">
                                {slotIdx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onReorderSlot(meal.id, slot.id, -1)
                                    }
                                    title="Gang omhoog"
                                    className="rounded p-0.5 text-[#B3A798] hover:bg-[#EFE8DC] hover:text-[#1B3A2D]"
                                  >
                                    <ArrowUp className="h-3 w-3" />
                                  </button>
                                )}
                                {slotIdx < meal.slots.length - 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onReorderSlot(meal.id, slot.id, 1)
                                    }
                                    title="Gang omlaag"
                                    className="rounded p-0.5 text-[#B3A798] hover:bg-[#EFE8DC] hover:text-[#1B3A2D]"
                                  >
                                    <ArrowDown className="h-3 w-3" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenSlotEdit(meal.id, slot.id)
                                  }
                                  title="Gang hernoemen, gerecht & kok bewerken"
                                  className="rounded p-0.5 text-[#8C8073] hover:bg-[#EFE8DC] hover:text-[#1B3A2D]"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                                {recipe && (
                                  <button
                                    type="button"
                                    onClick={() => onClearSlot(meal.id, slot.id)}
                                    title="Gerecht leegmaken"
                                    className="rounded p-0.5 text-[#B3A798] hover:bg-[#EFE8DC] hover:text-[#7C2332]"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {recipe ? (
                              <div
                                onClick={() =>
                                  onInspectRecipe(
                                    recipe,
                                    Math.round(
                                      meal.guests.length *
                                        (slot.portionScale ?? 1) *
                                        10
                                    ) / 10,
                                    meal.title
                                  )
                                }
                                className="cursor-pointer space-y-1"
                              >
                                <div className="flex items-start gap-2">
                                  {recipe.imageUrl && (
                                    <DishThumb
                                      src={recipe.imageUrl}
                                      alt={recipe.name}
                                      className="h-9 w-11 shrink-0 rounded-lg border border-[#E5DBC9]"
                                    />
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="font-serif text-xs font-semibold text-[#1E1C1A] leading-snug line-clamp-2 hover:text-[#1B3A2D]">
                                      {recipe.name}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-1 text-[10px]">
                                  {slot.assignedChef && (
                                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#1B3A2D]/10 px-1.5 py-0.2 font-semibold text-[#1B3A2D]">
                                      <ChefHat className="h-2.5 w-2.5" />{" "}
                                      {slot.assignedChef}
                                    </span>
                                  )}
                                  {slot.portionScale &&
                                    slot.portionScale !== 1 && (
                                      <span
                                        title="Aangepaste gang-portiegrootte"
                                        className="rounded-full bg-[#B88A38]/15 px-1.5 py-0.2 font-semibold text-[#7E5A14]"
                                      >
                                        {slot.portionScale}× portie
                                      </span>
                                    )}
                                  {(slot.selectedWine ||
                                    !recipe.winePairing.primary.startsWith(
                                      "Volgt het"
                                    )) && (
                                    <span
                                      className={`inline-flex items-center gap-0.5 truncate max-w-full ${
                                        slot.selectedWine
                                          ? "rounded-full bg-[#7C2332]/10 px-1.5 py-0.2 font-semibold text-[#7C2332]"
                                          : "text-[#7C2332]"
                                      }`}
                                    >
                                      <Wine className="h-2.5 w-2.5 shrink-0" />
                                      <span className="truncate">
                                        {slot.selectedWine ||
                                          recipe.winePairing.primary}
                                      </span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onOpenSlotEdit(meal.id, slot.id)}
                                className="w-full py-1 text-left text-[11px] italic text-[#9B9083] hover:text-[#1B3A2D]"
                              >
                                Sleep gerecht hierheen of klik...
                              </button>
                            )}
                          </div>
                        );
                      })}

                      {addingSlotMealId === meal.id ? (
                        <div className="rounded-xl border border-[#DED4C4] bg-[#FAF7F2] p-2 space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-semibold text-[#5A5147]">
                            <span>Kies soort gang:</span>
                            <button
                              type="button"
                              onClick={() => setAddingSlotMealId(null)}
                              className="text-[#8C8073] hover:text-[#1E1C1A]"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {QUICK_SLOT_TYPES.map((t) => (
                              <button
                                key={t.label}
                                type="button"
                                onClick={() => {
                                  onAddSlotToMeal(meal.id, t.label, t.courses);
                                  setAddingSlotMealId(null);
                                }}
                                className="rounded-full border border-[#DED4C4] bg-white px-2 py-0.5 text-[10px] font-medium text-[#1E1C1A] hover:border-[#1B3A2D] hover:bg-[#1B3A2D] hover:text-white transition-colors"
                              >
                                + {t.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAddingSlotMealId(meal.id)}
                          className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-[#D8CCB8] py-1.5 text-[11px] font-medium text-[#7A6F63] hover:border-[#1B3A2D] hover:text-[#1B3A2D]"
                        >
                          <Plus className="h-3 w-3" /> Gang toevoegen
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        ))}
      </div>

      <AddDishModal
        open={showAddDishModal}
        onClose={() => setShowAddDishModal(false)}
        currentUser={currentUser}
        defaultCourses={courseFilter !== "all" ? [courseFilter] : ["hoofd"]}
        defaultName={query}
        title="Nieuw gerecht toevoegen"
        submitLabel="Toevoegen aan lijst"
        onCreateRecipe={(recipe) => {
          onAddSuggestion(recipe);
          setQuery("");
        }}
      />
    </div>
  );
}

function PaletteCard({
  recipe,
  ups,
  isFixed,
  placedOn = [],
  dimmed = false,
  tentativeLabel,
  onDragStart,
  onDragEnd,
  onClick,
}: {
  recipe: Recipe;
  ups: number;
  isFixed: boolean;
  placedOn?: string[];
  dimmed?: boolean;
  tentativeLabel?: string;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onClick: () => void;
}) {
  return (
    <div
      draggable={!dimmed}
      onDragStart={!dimmed ? onDragStart : undefined}
      onDragEnd={!dimmed ? onDragEnd : undefined}
      onClick={onClick}
      className={`group flex items-start gap-2 rounded-xl border p-2 transition-all ${
        dimmed
          ? "border-[#EAE1D2] bg-[#FAF7F2] opacity-55 cursor-pointer hover:opacity-80"
          : isFixed
          ? "border-[#D9C28E] bg-[#FFFDF7] hover:border-[#B88A38] cursor-grab active:cursor-grabbing"
          : "border-[#EAE1D2] bg-white hover:border-[#1B3A2D]/40 cursor-grab active:cursor-grabbing"
      }`}
    >
      {!dimmed && (
        <GripVertical className="h-3.5 w-3.5 shrink-0 text-[#C2B6A4] mt-1" />
      )}
      {recipe.imageUrl && (
        <DishThumb
          src={recipe.imageUrl}
          alt={recipe.name}
          className={`h-10 w-12 shrink-0 rounded-lg border border-[#E5DBC9] ${
            dimmed ? "grayscale-[40%]" : ""
          }`}
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-serif text-xs font-semibold text-[#1E1C1A] group-hover:text-[#1B3A2D] leading-snug line-clamp-2">
          {recipe.name}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[9px]">
          <span className="rounded bg-[#F3EDE2] px-1.5 py-0.2 font-medium text-[#5A5147]">
            {COURSE_LABELS[recipe.courses[0]]}
          </span>
          {placedOn.length > 0 && (
            <span className="rounded bg-emerald-100 px-1.5 py-0.2 font-semibold text-emerald-800">
              ✓ {placedOn.join(", ")}
            </span>
          )}
          {ups > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded bg-[#1B3A2D]/10 px-1.5 py-0.2 font-semibold text-[#1B3A2D]">
              <ThumbsUp className="h-2.5 w-2.5" /> {ups}
            </span>
          )}
          {!dimmed && tentativeLabel && (
            <span className="rounded bg-[#7C2332]/10 px-1.5 py-0.2 font-semibold text-[#7C2332]">
              {tentativeLabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
