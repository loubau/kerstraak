"use client";

import React, { useMemo, useState } from "react";
import {
  ChefHat,
  Check,
  Clock,
  ExternalLink,
  Users,
  Wine,
  Sparkles,
  Flame,
} from "lucide-react";
import { KerstraakState, MealId, Recipe } from "@/lib/types";
import { formatScaledAmount, scaleIngredientAmount } from "@/lib/shopping";
import { DishThumb } from "./DishThumb";

interface CookingModeViewProps {
  state: KerstraakState;
  allRecipes: Recipe[];
  currentUser: string;
}

export function CookingModeView({
  state,
  allRecipes,
  currentUser,
}: CookingModeViewProps) {
  const [mealId, setMealId] = useState<MealId>("kerstavond");
  const [chefFilter, setChefFilter] = useState<string>("mine"); // "mine" | "all" | specific chef name
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [checkedIngs, setCheckedIngs] = useState<Record<string, boolean>>({});
  const [doneSteps, setDoneSteps] = useState<Record<string, boolean>>({});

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
    // If "mine" has no assigned dishes yet for this meal, gracefully show all so the user sees recipes immediately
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

  return (
    <div className="space-y-4">
      {/* Compact Day & Chef Selector */}
      <div className="rounded-2xl border border-[#E5DBC9] bg-white p-4 shadow-xs space-y-3">
        {/* Horizontal scrollable meal pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {state.meals.map((m) => {
            const active = m.id === activeMeal.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMealId(m.id);
                  setSelectedSlotId(null);
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#1B3A2D] text-[#FAF7F2]"
                    : "bg-[#F3EDE2] text-[#5A5147] hover:bg-[#E8DFD1]"
                }`}
              >
                {m.shortTitle || m.title} · {m.guests.length}p
              </button>
            );
          })}
        </div>

        {/* Chef switcher: Mine | All | Specific others */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#F3EDE2] pt-2.5 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold text-[#7A6F63] mr-1">
            <ChefHat className="h-3.5 w-3.5" /> Recepten van:
          </span>
          <button
            type="button"
            onClick={() => {
              setChefFilter("mine");
              setSelectedSlotId(null);
            }}
            className={`rounded-full px-3 py-1 font-semibold transition-colors ${
              chefFilter === "mine"
                ? "bg-[#7C2332] text-white"
                : "bg-[#F5F1E8] text-[#5A5147] hover:bg-[#EAE1D2]"
            }`}
          >
            Mij ({currentUser})
          </button>
          <button
            type="button"
            onClick={() => {
              setChefFilter("all");
              setSelectedSlotId(null);
            }}
            className={`rounded-full px-3 py-1 font-medium transition-colors ${
              chefFilter === "all"
                ? "bg-[#7C2332] text-white"
                : "bg-[#F5F1E8] text-[#5A5147] hover:bg-[#EAE1D2]"
            }`}
          >
            Iedereen ({cookableSlots.length})
          </button>
          {chefsInMeal
            .filter((c) => c !== currentUser && c !== "Samen")
            .map((chef) => (
              <button
                key={chef}
                type="button"
                onClick={() => {
                  setChefFilter(chef);
                  setSelectedSlotId(null);
                }}
                className={`rounded-full px-3 py-1 font-medium transition-colors ${
                  chefFilter === chef
                    ? "bg-[#7C2332] text-white"
                    : "bg-[#F5F1E8] text-[#5A5147] hover:bg-[#EAE1D2]"
                }`}
              >
                {chef}
              </button>
            ))}
        </div>

        {chefFilter === "mine" && !hasMineInMeal && cookableSlots.length > 0 && (
          <p className="text-[11px] text-[#8C8073]">
            Er staan bij {activeMeal.title} nog geen gerechten op naam van {currentUser} — je ziet hieronder alle gekozen gerechten (wijs jezelf toe via Menu → Bewerken).
          </p>
        )}
      </div>

      {/* Quick-Switch Dish Tabs */}
      {visibleSlots.length > 0 ? (
        <>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {visibleSlots.map(({ slot, recipe }) => {
              const active = activeEntry?.slot.id === slot.id;
              return (
                <button
                  key={slot.id}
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
                  </div>
                  <div className="font-serif text-sm font-semibold mt-0.5 max-w-[220px] truncate">
                    {recipe.name}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Kitchen Recipe Sheet */}
          {activeEntry && (
            <div className="rounded-3xl border border-[#E5DBC9] bg-white shadow-xs overflow-hidden">
              <div className="border-b border-[#EFE8DC] bg-[#FAF7F2] px-5 py-4 sm:px-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {activeEntry.recipe.imageUrl && (
                      <DishThumb
                        src={activeEntry.recipe.imageUrl}
                        alt={activeEntry.recipe.name}
                        className="h-16 w-20 sm:h-20 sm:w-28 shrink-0 rounded-xl border border-[#E5DBC9]"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#7C2332] font-semibold">
                        <span>{activeEntry.slot.label}</span>
                        {activeEntry.slot.assignedChef && (
                          <span className="rounded-full bg-[#1B3A2D]/10 px-2.5 py-0.5 text-[#1B3A2D]">
                            Kok: {activeEntry.slot.assignedChef}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#DED4C4] px-2.5 py-0.5 text-[#4A423A]">
                          <Users className="h-3 w-3" /> {activeMeal.guests.length} eters
                        </span>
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
                            Origineel recept / Video <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#7C2332]/20 bg-[#7C2332]/[0.05] px-3 py-2 text-xs text-[#7C2332]">
                    <span className="font-semibold flex items-center gap-1">
                      <Wine className="h-3.5 w-3.5" /> {activeEntry.recipe.winePairing.primary}
                    </span>
                  </div>
                </div>

                {/* Prep & Chef Tip */}
                <div className="mt-3 grid gap-2 sm:grid-cols-2 text-xs">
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
              </div>

              {/* Two-column Kitchen Layout: Mise-en-place + Steps */}
              <div className="grid md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-[#EFE8DC]">
                {/* Mise-en-place Ingredients */}
                <div className="md:col-span-2 p-5 sm:p-6">
                  <h3 className="font-serif text-lg font-semibold text-[#1E1C1A] mb-3">
                    Mise-en-place ({activeMeal.guests.length}p)
                  </h3>
                  <ul className="space-y-2">
                    {activeEntry.recipe.ingredients.map((ing, idx) => {
                      const key = `${activeEntry.slot.id}-ing-${idx}`;
                      const done = Boolean(checkedIngs[key]);
                      const scaled = scaleIngredientAmount(
                        ing.amount,
                        activeEntry.recipe.servings,
                        activeMeal.guests.length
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
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors ${
                              done
                                ? "bg-[#FAF7F2] text-[#9B9083] line-through"
                                : "hover:bg-[#FAF7F2] text-[#1E1C1A]"
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                                  done
                                    ? "bg-[#1B3A2D] border-[#1B3A2D] text-white"
                                    : "border-[#CFC4B2] bg-white"
                                }`}
                              >
                                {done && <Check className="h-3.5 w-3.5" />}
                              </span>
                              <span className="truncate">{ing.item}</span>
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

                {/* Steps */}
                <div className="md:col-span-3 p-5 sm:p-6">
                  <h3 className="font-serif text-lg font-semibold text-[#1E1C1A] mb-3 flex items-center gap-2">
                    <Flame className="h-4.5 w-4.5 text-[#7C2332]" />
                    Bereiding (tik om af te vinken)
                  </h3>
                  <ol className="space-y-3">
                    {activeEntry.recipe.steps.map((step, i) => {
                      const key = `${activeEntry.slot.id}-step-${i}`;
                      const done = Boolean(doneSteps[key]);
                      return (
                        <li key={key}>
                          <button
                            type="button"
                            onClick={() =>
                              setDoneSteps((prev) => ({
                                ...prev,
                                [key]: !prev[key],
                              }))
                            }
                            className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left text-sm sm:text-base leading-relaxed transition-all ${
                              done
                                ? "border-[#EFE8DC] bg-[#FAF7F2] text-[#9B9083] line-through"
                                : "border-[#E5DBC9] bg-white text-[#1E1C1A] hover:border-[#1B3A2D]/40"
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
          Nog geen gerechten ingepland voor <strong>{activeMeal.title}</strong>. Kies eerst gerechten in het <strong>Menu</strong>-overzicht!
        </div>
      )}
    </div>
  );
}
