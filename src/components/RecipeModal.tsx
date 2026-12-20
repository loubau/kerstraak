"use client";

import React from "react";
import {
  X,
  Wine,
  Sparkles,
  ExternalLink,
  Clock,
  Camera,
  Leaf,
  Users,
  ChefHat,
} from "lucide-react";
import { Recipe } from "@/lib/types";
import { formatScaledAmount, scaleIngredientAmount } from "@/lib/shopping";
import { COURSE_LABELS } from "@/data/recipes";
import { DishThumb } from "./DishThumb";

interface RecipeModalProps {
  recipe: Recipe | null;
  guestCount: number;
  mealTitle?: string;
  onClose: () => void;
}

export function RecipeModal({
  recipe,
  guestCount,
  mealTitle,
  onClose,
}: RecipeModalProps) {
  if (!recipe) return null;

  const effectiveGuests = Math.max(1, guestCount || recipe.servings);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 backdrop-blur-[2px] transition-opacity"
      onClick={onClose}
    >
      <div
        className="relative h-full w-full max-w-2xl overflow-y-auto bg-[#FAF7F2] shadow-2xl border-l border-[#E5DBC9]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top sticky header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#E5DBC9] bg-[#FAF7F2]/95 px-6 py-5 backdrop-blur-md">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              {recipe.isNew2026 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#1B3A2D] px-2.5 py-0.5 text-[11px] font-medium text-[#FAF7F2]">
                  <Sparkles className="h-3 w-3" /> Nieuw 2026 Fusion
                </span>
              )}
              {recipe.isSignatureAnchor && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#B88A38]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#7E5A14]">
                  ★ {recipe.id.startsWith("fiona") ? "Vast 2e Kerstdag (Fiona)" : "Vast bijgerecht (Ies)"}
                </span>
              )}
              {recipe.courses.map((c) => (
                <span
                  key={c}
                  className="rounded-full bg-[#EDE6D8] px-2.5 py-0.5 text-[11px] font-medium text-[#5A5147]"
                >
                  {COURSE_LABELS[c]}
                </span>
              ))}
              {recipe.isVegetarian && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                  <Leaf className="h-3 w-3" /> Vega
                </span>
              )}
            </div>
            <h2 className="font-serif text-2xl font-semibold text-[#1E1C1A] leading-snug">
              {recipe.name}
            </h2>
            <p className="mt-1 text-sm text-[#6B6156] flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <ChefHat className="h-3.5 w-3.5" /> {recipe.chefSource}
              </span>
              {recipe.yearsUsed.length > 0 && (
                <span className="text-xs text-[#8C8073]">
                  · {recipe.yearsUsed.join(", ")}
                </span>
              )}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Sluiten"
            className="rounded-full p-2 text-[#6B6156] hover:bg-[#EAE1D2] hover:text-[#1E1C1A] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {/* Dish Photo Banner */}
          {recipe.imageUrl && (
            <div className="overflow-hidden rounded-2xl border border-[#E5DBC9]">
              <DishThumb
                src={recipe.imageUrl}
                alt={recipe.name}
                className="h-48 sm:h-56 w-full"
              />
            </div>
          )}

          {/* Subtle Leonie dietary note */}
          {(recipe.containsFishSeafood || recipe.containsOrganMeat) && (
            <div className="rounded-xl border border-[#E5DBC9] bg-[#F5EFE5] px-4 py-3 text-xs text-[#5A4E40]">
              <span className="font-semibold text-[#7A6238]">Notitie Leonie:</span>{" "}
              bevat{" "}
              {[
                recipe.containsFishSeafood && "vis/zeevruchten/slakken",
                recipe.containsOrganMeat && "orgaanvlees",
              ]
                .filter(Boolean)
                .join(" en ")}
              {" "}— ze slaat dit gerecht over (of houd een klein alternatief apart).
            </div>
          )}

          {/* Book photo notice */}
          {recipe.needsBookPhoto && (
            <div className="flex items-start gap-3 rounded-xl border border-[#D9CCB8] bg-[#F3ECE0] p-3.5 text-sm text-[#4D443B]">
              <Camera className="h-4 w-4 shrink-0 text-[#8A692C] mt-0.5" />
              <div>
                <span className="font-semibold">Boekreferentie ({recipe.bookReference}):</span>{" "}
                Ingrediënten zijn nauwkeurig gereconstrueerd op basis van chef &amp; spreadsheet. Maak eventueel een foto van de pagina als jullie deze kiezen!
              </div>
            </div>
          )}

          {/* Wine pairing card */}
          <div className="rounded-2xl border border-[#7C2332]/20 bg-gradient-to-br from-[#7C2332]/[0.06] to-[#FAF7F2] p-4">
            <div className="flex items-center gap-2 text-[#7C2332] font-semibold text-sm mb-1.5">
              <Wine className="h-4 w-4" />
              Sommelier Wijnadvies
            </div>
            <p className="font-serif text-lg font-medium text-[#1E1C1A]">
              {recipe.winePairing.primary}
            </p>
            {recipe.winePairing.alternatives.length > 0 && (
              <p className="text-xs text-[#6B6156] mt-1">
                Alternatieven: {recipe.winePairing.alternatives.join(" · ")}
              </p>
            )}
            <p className="text-sm text-[#4A423A] mt-2 leading-relaxed">
              {recipe.winePairing.notes}
            </p>
          </div>

          {/* Chef tip & prep ahead */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#E5DBC9] bg-white p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1B3A2D] mb-1">
                <Sparkles className="h-3.5 w-3.5" /> Chef Tip
              </div>
              <p className="text-sm text-[#3E3832] leading-relaxed">
                {recipe.chefTip}
              </p>
            </div>
            {recipe.prepAhead && (
              <div className="rounded-xl border border-[#E5DBC9] bg-white p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#8A692C] mb-1">
                  <Clock className="h-3.5 w-3.5" /> Voorbereiding
                </div>
                <p className="text-sm text-[#3E3832] leading-relaxed">
                  {recipe.prepAhead}
                </p>
              </div>
            )}
          </div>

          {/* Scaled Ingredients */}
          <div className="rounded-2xl border border-[#E5DBC9] bg-white p-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#EFE8DC] pb-3 mb-3">
              <h3 className="font-serif text-lg font-semibold text-[#1E1C1A]">
                Ingrediënten
              </h3>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B3A2D]/10 px-3 py-1 text-xs font-semibold text-[#1B3A2D]">
                <Users className="h-3.5 w-3.5" />
                Geschaald voor {effectiveGuests} eters
                {mealTitle ? ` (${mealTitle})` : ""}
              </span>
            </div>
            <ul className="divide-y divide-[#F3EDE2]">
              {recipe.ingredients.map((ing, idx) => {
                const scaled = scaleIngredientAmount(
                  ing.amount,
                  recipe.servings,
                  effectiveGuests
                );
                return (
                  <li
                    key={idx}
                    className="flex items-baseline justify-between gap-4 py-2 text-sm"
                  >
                    <div>
                      <span className="text-[#1E1C1A] font-medium">
                        {ing.item}
                      </span>
                      {ing.note && (
                        <span className="ml-2 text-xs text-[#8A692C]">
                          ({ing.note})
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold text-[#1B3A2D] bg-[#F5F1E8] px-2 py-0.5 rounded">
                      {formatScaledAmount(scaled, ing.unit)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Preparation steps */}
          <div className="rounded-2xl border border-[#E5DBC9] bg-white p-5">
            <h3 className="font-serif text-lg font-semibold text-[#1E1C1A] mb-3">
              Bereidingswijze
            </h3>
            <ol className="space-y-3">
              {recipe.steps.map((step, i) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed text-[#35302A]">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1B3A2D] text-xs font-semibold text-[#FAF7F2]">
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* External Source Link */}
          {recipe.sourceUrl && (
            <div className="pt-1">
              <a
                href={recipe.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#1B3A2D] hover:text-[#7C2332] underline underline-offset-4"
              >
                <ExternalLink className="h-4 w-4" />
                Bekijk originele bron
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
