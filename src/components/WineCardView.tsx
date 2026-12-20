"use client";

import React from "react";
import { Wine, Users, Sparkles } from "lucide-react";
import { KerstraakState, Recipe } from "@/lib/types";

interface WineCardViewProps {
  state: KerstraakState;
  allRecipes: Recipe[];
  onInspectRecipe: (recipe: Recipe, guestCount: number, mealTitle: string) => void;
}

export function WineCardView({
  state,
  allRecipes,
  onInspectRecipe,
}: WineCardViewProps) {
  const recipeMap = new Map(allRecipes.map((r) => [r.id, r]));

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#7C2332]/20 bg-gradient-to-br from-[#7C2332]/[0.07] via-white to-[#FAF7F2] p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#7C2332] mb-1">
              Sommelier Advies · Kerstraak &lsquo;26
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1E1C1A] flex items-center gap-2.5">
              <Wine className="h-6 w-6 text-[#7C2332]" />
              Wijnkaart Kerstraak {state.year}
            </h2>
            <p className="text-sm text-[#5A5147] mt-1.5 max-w-2xl">
              Per gang afgestemd op het actuele menu. Voor lichtere Frans-Aziatische gerechten werken frisse zuren, mineraliteit (Riesling, Chablis, Crémant) en soepel rood (Pinot Noir, Beaujolais) het allerbeste.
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
                Boolean(x && x.recipe.winePairing.primary && !x.recipe.winePairing.primary.startsWith("Volgt het"))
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
                  const isMain = slot.allowedCourses.includes("hoofd") && !slot.allowedCourses.includes("amuse") && !slot.allowedCourses.includes("hapje");
                  const estBottles =
                    guestCount > 0 && recipe.winePairing.bottlesPer6Guests !== 0
                      ? isMain
                        ? Math.max(1, Math.round(guestCount / 4.5))
                        : Math.max(1, Math.round(guestCount / 6.5))
                      : null;

                  return (
                    <div
                      key={slot.id}
                      onClick={() => onInspectRecipe(recipe, guestCount, meal.title)}
                      className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between hover:bg-[#FAF7F2]/60 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#8C8073]">
                            {slot.label}
                          </span>
                          <span className="text-xs text-[#B8AC9D]">·</span>
                          <span className="text-sm font-medium text-[#5A5147]">
                            {recipe.name}
                          </span>
                        </div>
                        <p className="mt-1 font-serif text-lg font-medium text-[#7C2332]">
                          {recipe.winePairing.primary}
                        </p>
                        {recipe.winePairing.alternatives.length > 0 && (
                          <p className="text-xs text-[#7A6F63] mt-0.5">
                            Of: {recipe.winePairing.alternatives.join(" · ")}
                          </p>
                        )}
                        <p className="text-xs text-[#4A423A] mt-1.5 leading-relaxed">
                          {recipe.winePairing.notes}
                        </p>
                      </div>

                      {estBottles !== null && (
                        <div className="shrink-0 sm:text-right">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#7C2332]/10 px-3 py-1 text-xs font-semibold text-[#7C2332]">
                            ~{estBottles} {estBottles === 1 ? "fles" : "flessen"}
                          </span>
                        </div>
                      )}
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
