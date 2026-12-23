"use client";

import React, { useState } from "react";
import { Wine, Users, Sparkles, Pencil, Check, RotateCcw, X } from "lucide-react";
import { KerstraakState, MealId, Recipe } from "@/lib/types";

interface WineCardViewProps {
  state: KerstraakState;
  allRecipes: Recipe[];
  onInspectRecipe: (recipe: Recipe, guestCount: number, mealTitle: string) => void;
  onUpdateSlotWine: (
    mealId: MealId,
    slotId: string,
    selectedWine: string | null,
    wineBottles?: number | null
  ) => void;
}

export function WineCardView({
  state,
  allRecipes,
  onInspectRecipe,
  onUpdateSlotWine,
}: WineCardViewProps) {
  const recipeMap = new Map(allRecipes.map((r) => [r.id, r]));
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftWine, setDraftWine] = useState("");
  const [draftBottles, setDraftBottles] = useState<string>("");

  function startEdit(
    key: string,
    currentWine: string | null | undefined,
    currentBottles: number | null | undefined
  ) {
    setEditingKey(key);
    setDraftWine(currentWine || "");
    setDraftBottles(
      currentBottles !== null && currentBottles !== undefined
        ? String(currentBottles)
        : ""
    );
  }

  function saveEdit(mealId: MealId, slotId: string) {
    const trimmed = draftWine.trim();
    const parsedBottles =
      draftBottles.trim() === ""
        ? null
        : Math.max(0, Number.parseInt(draftBottles, 10));
    onUpdateSlotWine(
      mealId,
      slotId,
      trimmed || null,
      Number.isNaN(parsedBottles) ? null : parsedBottles
    );
    setEditingKey(null);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#7C2332]/20 bg-gradient-to-br from-[#7C2332]/[0.07] via-white to-[#FAF7F2] p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#7C2332] mb-1">
              Wijnkaart &amp; Sommelier · Kerstraak &lsquo;26
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1E1C1A] flex items-center gap-2.5">
              <Wine className="h-6 w-6 text-[#7C2332]" />
              Wijnkaart Kerstraak {state.year}
            </h2>
            <p className="text-sm text-[#5A5147] mt-1.5 max-w-2xl">
              Kies per gang een eigen fles of klik een sommelier-suggestie aan om de definitieve wijnkaart vast te leggen.
            </p>
          </div>
          <div className="rounded-xl bg-white/80 border border-[#E5DBC9] px-4 py-3 text-xs text-[#5A5147]">
            <p className="font-semibold text-[#7C2332] flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5" /> Vuistregel flessen
            </p>
            <p className="mt-1">Amuse / voor / tussen / na: ~1 glas p.p. (1 fles / 6–7p)</p>
            <p>Hoofdgerecht: ~1,5–2 glazen p.p. (1 fles / 4–5p)</p>
          </div>
        </div>
      </div>

      <div className="space-y-5">
        {state.meals.map((meal) => {
          const guestCount = meal.guests.length;
          const pairings = meal.slots
            .map((slot) => {
              const recipe = slot.recipeId ? recipeMap.get(slot.recipeId) : null;
              return recipe ? { slot, recipe } : null;
            })
            .filter(
              (x): x is { slot: (typeof meal.slots)[number]; recipe: Recipe } =>
                Boolean(
                  x &&
                    x.recipe.id !== "kerst-restjes-hergebruik" &&
                    (x.slot.selectedWine ||
                      (x.recipe.winePairing.primary &&
                        !x.recipe.winePairing.primary.startsWith("Volgt het")))
                )
            );

          if (pairings.length === 0) return null;

          return (
            <div
              key={meal.id}
              className="rounded-2xl border border-[#E5DBC9] bg-white overflow-hidden shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE8DC] bg-[#FAF7F2] px-5 py-3.5">
                <div>
                  <h3 className="font-serif text-xl font-semibold text-[#1E1C1A]">
                    {meal.title}
                  </h3>
                  <p className="text-xs text-[#6B6156]">{meal.dateLabel}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B3A2D]/10 px-3 py-1 text-xs font-semibold text-[#1B3A2D]">
                  <Users className="h-3.5 w-3.5" /> {guestCount} gasten
                </span>
              </div>

              <div className="divide-y divide-[#F4EFE6]">
                {pairings.map(({ slot, recipe }) => {
                  const rowKey = `${meal.id}::${slot.id}`;
                  const isEditing = editingKey === rowKey;
                  const isMain =
                    slot.allowedCourses.includes("hoofd") &&
                    !slot.allowedCourses.includes("amuse") &&
                    !slot.allowedCourses.includes("hapje");
                  const estBottles =
                    slot.wineBottles !== null && slot.wineBottles !== undefined
                      ? slot.wineBottles
                      : guestCount > 0 && recipe.winePairing.bottlesPer6Guests !== 0
                      ? isMain
                        ? Math.max(1, Math.round(guestCount / 4.5))
                        : Math.max(1, Math.round(guestCount / 6.5))
                      : null;

                  const hasCustomWine = Boolean(slot.selectedWine?.trim());
                  const suggestions = [
                    recipe.winePairing.primary,
                    ...(recipe.winePairing.alternatives || []),
                  ].filter(
                    (s) =>
                      s &&
                      !s.startsWith("Volgt het") &&
                      !s.startsWith("Nog te bepalen")
                  );

                  return (
                    <div
                      key={slot.id}
                      className="px-5 py-4 hover:bg-[#FAF7F2]/50 transition-colors"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#8C8073]">
                              {slot.label}
                            </span>
                            <span className="hidden sm:inline text-xs text-[#B8AC9D]">
                              ·
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onInspectRecipe(recipe, guestCount, meal.title)
                              }
                              className="text-sm font-medium text-[#5A5147] hover:text-[#1B3A2D] hover:underline text-left"
                            >
                              {recipe.name}
                            </button>
                          </div>

                          {!isEditing ? (
                            <>
                              <div className="mt-1 flex items-center gap-2 flex-wrap">
                                <p className="font-serif text-lg font-medium text-[#7C2332]">
                                  {hasCustomWine
                                    ? slot.selectedWine
                                    : recipe.winePairing.primary}
                                </p>
                                {hasCustomWine ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#1B3A2D] px-2 py-0.5 text-[10px] font-semibold text-white">
                                    <Check className="h-2.5 w-2.5" /> Gekozen
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-[#F3EDE2] px-2 py-0.5 text-[10px] font-medium text-[#7A6F63]">
                                    Suggestie
                                  </span>
                                )}
                              </div>

                              {hasCustomWine && suggestions.length > 0 && (
                                <p className="text-xs text-[#8C8073] mt-0.5">
                                  Sommelier-suggestie: {suggestions[0]}
                                </p>
                              )}

                              {!hasCustomWine &&
                                recipe.winePairing.alternatives.length > 0 && (
                                  <p className="text-xs text-[#7A6F63] mt-0.5">
                                    Of: {recipe.winePairing.alternatives.join(" · ")}
                                  </p>
                                )}

                              {recipe.winePairing.notes && (
                                <p className="text-xs text-[#4A423A] mt-1.5 leading-relaxed">
                                  {recipe.winePairing.notes}
                                </p>
                              )}
                            </>
                          ) : (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                saveEdit(meal.id, slot.id);
                              }}
                              className="mt-2.5 space-y-2.5 rounded-xl border border-[#DED4C4] bg-[#FAF7F2] p-3"
                            >
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  autoFocus
                                  value={draftWine}
                                  onChange={(e) => setDraftWine(e.target.value)}
                                  placeholder="Bijv. Chablis Premier Cru 2022 of eigen fles..."
                                  className="flex-1 rounded-lg border border-[#DED4C4] bg-white px-3 py-1.5 text-sm text-[#1E1C1A] focus:border-[#7C2332] focus:outline-none"
                                />
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <label className="text-xs text-[#6B6156]">
                                    Flessen:
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={20}
                                    value={draftBottles}
                                    onChange={(e) =>
                                      setDraftBottles(e.target.value)
                                    }
                                    placeholder={
                                      estBottles !== null
                                        ? String(estBottles)
                                        : "1"
                                    }
                                    className="w-16 rounded-lg border border-[#DED4C4] bg-white px-2 py-1.5 text-sm text-[#1E1C1A] focus:border-[#7C2332] focus:outline-none"
                                  />
                                </div>
                              </div>

                              {suggestions.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C8073]">
                                    Suggesties:
                                  </span>
                                  {suggestions.map((sug) => (
                                    <button
                                      key={sug}
                                      type="button"
                                      onClick={() => setDraftWine(sug)}
                                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                                        draftWine.trim() === sug
                                          ? "border-[#7C2332] bg-[#7C2332] text-white"
                                          : "border-[#DED4C4] bg-white text-[#5A5147] hover:border-[#7C2332] hover:text-[#7C2332]"
                                      }`}
                                    >
                                      {sug}
                                    </button>
                                  ))}
                                </div>
                              )}

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <div>
                                  {hasCustomWine && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onUpdateSlotWine(
                                          meal.id,
                                          slot.id,
                                          null,
                                          null
                                        );
                                        setEditingKey(null);
                                      }}
                                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#7A6F63] hover:bg-[#EAE1D2] hover:text-[#7C2332]"
                                    >
                                      <RotateCcw className="h-3 w-3" /> Terug naar suggestie
                                    </button>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingKey(null)}
                                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-[#6B6156] hover:bg-[#EAE1D2]"
                                  >
                                    <X className="h-3 w-3" /> Annuleren
                                  </button>
                                  <button
                                    type="submit"
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#7C2332] px-3 py-1 text-xs font-semibold text-white hover:bg-[#611B27]"
                                  >
                                    <Check className="h-3 w-3" /> Opslaan
                                  </button>
                                </div>
                              </div>
                            </form>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0 sm:flex-col sm:items-end">
                          {estBottles !== null && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#7C2332]/10 px-3 py-1 text-xs font-semibold text-[#7C2332]">
                              {slot.wineBottles !== null &&
                              slot.wineBottles !== undefined
                                ? ""
                                : "~"}
                              {estBottles}{" "}
                              {estBottles === 1 ? "fles" : "flessen"}
                            </span>
                          )}
                          {!isEditing && (
                            <button
                              type="button"
                              onClick={() =>
                                startEdit(
                                  rowKey,
                                  slot.selectedWine,
                                  slot.wineBottles
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-xl border border-[#DED4C4] bg-[#FAF7F2] px-2.5 py-1 text-xs font-semibold text-[#7C2332] hover:bg-[#7C2332] hover:text-white transition-colors"
                            >
                              <Pencil className="h-3 w-3" />
                              {hasCustomWine ? "Wijzigen" : "Wijn kiezen"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
