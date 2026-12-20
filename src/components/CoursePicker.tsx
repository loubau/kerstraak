"use client";

import React, { useMemo, useRef, useState, useEffect } from "react";
import {
  ChevronDown,
  Search,
  Sparkles,
  Leaf,
  Check,
  X,
  Wine,
} from "lucide-react";
import { CourseSlot, KerstraakState, MealPlan, Recipe } from "@/lib/types";
import { DishRecommendation, rankRecipesForSlot } from "@/lib/scoring";

interface CoursePickerProps {
  state: KerstraakState;
  meal: MealPlan;
  slot: CourseSlot;
  allRecipes: Recipe[];
  leonieAttending: boolean;
  onSelect: (recipeId: string | null) => void;
}

export function CoursePicker({
  state,
  meal,
  slot,
  allRecipes,
  leonieAttending,
  onSelect,
}: CoursePickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"all" | "2026" | "archive">(
    "all"
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const ranked = useMemo(() => {
    const allRanked = rankRecipesForSlot(state, meal, slot, allRecipes);
    const q = query.trim().toLowerCase();
    return allRanked.filter((rec) => {
      if (sourceFilter === "2026" && !rec.recipe.isNew2026 && !rec.recipe.isSignatureAnchor) {
        return false;
      }
      if (sourceFilter === "archive" && (rec.recipe.isNew2026 || rec.recipe.isSignatureAnchor)) {
        return false;
      }
      if (!q) return true;
      return (
        rec.recipe.name.toLowerCase().includes(q) ||
        rec.recipe.chefSource.toLowerCase().includes(q) ||
        rec.recipe.styleTags.some((t) => t.toLowerCase().includes(q)) ||
        rec.recipe.yearsUsed.some((y) => String(y).includes(q)) ||
        rec.recipe.winePairing.primary.toLowerCase().includes(q)
      );
    });
  }, [state, meal, slot, allRecipes, query, sourceFilter]);

  const topPicks = ranked.slice(0, 4);
  const restPicks = ranked.slice(4);

  const selected = allRecipes.find((r) => r.id === slot.recipeId) || null;

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-all focus:outline-none focus:ring-2 focus:ring-[#1B3A2D]/20 ${
          selected
            ? "border-[#DED4C4] bg-[#FAF7F2] hover:border-[#1B3A2D]/50 hover:bg-white"
            : "border-dashed border-[#CBBDA6] bg-white hover:border-[#1B3A2D] hover:bg-[#FAF7F2]/60"
        }`}
      >
        <div className="min-w-0 flex-1">
          {selected ? (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium text-[#1E1C1A] truncate">
                {selected.name}
              </span>
              {selected.isNew2026 && (
                <span className="shrink-0 rounded-full bg-[#1B3A2D] px-2 py-0.5 text-[10px] font-semibold text-[#FAF7F2]">
                  2026
                </span>
              )}
              {selected.isSignatureAnchor && (
                <span className="shrink-0 rounded-full bg-[#B88A38]/20 px-2 py-0.5 text-[10px] font-semibold text-[#7E5A14]">
                  ★ {selected.id.startsWith("fiona") ? "Fiona" : "Ies"}
                </span>
              )}
            </div>
          ) : (
            <span className="text-[#7A6F63] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#B88A38]" />
              Kies een gerecht — gesorteerd op wijn, overlap &amp; kookgemak...
            </span>
          )}
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#6B6156] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-30 mt-2 max-h-[440px] overflow-hidden rounded-2xl border border-[#D8CCB8] bg-white shadow-xl flex flex-col">
          {/* Search + filter pills */}
          <div className="border-b border-[#EFE8DC] bg-[#FAF7F2] px-3 py-2.5 space-y-2">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-[#8C8073]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Zoek op gerecht, chef, wijn of jaar..."
                autoFocus
                className="w-full bg-transparent text-sm text-[#1E1C1A] placeholder-[#9B9083] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="text-[#8C8073] hover:text-[#1E1C1A]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: "all", label: "Beste match" },
                    { id: "2026", label: "Nieuw 2026" },
                    { id: "archive", label: "Archief '21–'25" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSourceFilter(f.id)}
                    className={`rounded-full px-2.5 py-0.5 font-medium transition-colors ${
                      sourceFilter === f.id
                        ? "bg-[#1B3A2D] text-white"
                        : "bg-[#EFE8DC] text-[#5A5147] hover:bg-[#E4DAC9]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              {slot.recipeId && (
                <button
                  type="button"
                  onClick={() => {
                    onSelect(null);
                    setOpen(false);
                  }}
                  className="inline-flex items-center gap-1 text-[#8C8073] hover:text-[#7C2332]"
                >
                  <X className="h-3 w-3" /> Leegmaken
                </button>
              )}
            </div>
          </div>

          <div className="overflow-y-auto divide-y divide-[#F4EFE6]">
            {topPicks.length > 0 && (
              <div className="py-1.5">
                <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1B3A2D] flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-[#B88A38]" /> Beste match voor deze plek
                </div>
                {topPicks.map((rec) => (
                  <PickerRow
                    key={rec.recipe.id}
                    rec={rec}
                    isSelected={rec.recipe.id === slot.recipeId}
                    leonieAttending={leonieAttending}
                    onPick={() => {
                      onSelect(rec.recipe.id);
                      setOpen(false);
                    }}
                  />
                ))}
              </div>
            )}

            {restPicks.length > 0 && (
              <div className="py-1.5">
                <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#7A6F63]">
                  Overige passende gerechten ({restPicks.length})
                </div>
                {restPicks.map((rec) => (
                  <PickerRow
                    key={rec.recipe.id}
                    rec={rec}
                    isSelected={rec.recipe.id === slot.recipeId}
                    leonieAttending={leonieAttending}
                    onPick={() => {
                      onSelect(rec.recipe.id);
                      setOpen(false);
                    }}
                  />
                ))}
              </div>
            )}

            {ranked.length === 0 && (
              <div className="px-4 py-6 text-center text-sm text-[#8C8073]">
                Geen passende gerechten gevonden voor &ldquo;{query}&rdquo;.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PickerRow({
  rec,
  isSelected,
  leonieAttending,
  onPick,
}: {
  rec: DishRecommendation;
  isSelected: boolean;
  leonieAttending: boolean;
  onPick: () => void;
}) {
  const { recipe, reasons } = rec;
  const leonieFlag =
    leonieAttending && (recipe.containsFishSeafood || recipe.containsOrganMeat);

  return (
    <button
      type="button"
      onClick={onPick}
      className={`flex w-full items-start justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#FAF7F2] ${
        isSelected ? "bg-[#1B3A2D]/[0.06]" : ""
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-sm font-medium text-[#1E1C1A]">
            {recipe.name}
          </span>
          {recipe.isNew2026 && (
            <span className="rounded bg-[#1B3A2D]/10 px-1.5 py-0.2 text-[10px] font-semibold text-[#1B3A2D]">
              2026
            </span>
          )}
          {recipe.isVegetarian && (
            <Leaf className="h-3 w-3 text-emerald-700 shrink-0" />
          )}
          {leonieFlag && (
            <span className="rounded bg-[#F3ECE0] px-1.5 py-0.5 text-[10px] font-medium text-[#7A6238]">
              {recipe.containsOrganMeat ? "orgaan" : "vis"} · Leonie
            </span>
          )}
        </div>

        {/* Chef + Wine subtitle */}
        <div className="mt-0.5 text-xs text-[#7A6F63] flex items-center gap-2 flex-wrap">
          <span>{recipe.chefSource}</span>
          {!recipe.winePairing.primary.startsWith("Volgt het") && (
            <span className="inline-flex items-center gap-1 text-[#7C2332]/85">
              <Wine className="h-2.5 w-2.5" />
              {recipe.winePairing.primary}
            </span>
          )}
        </div>

        {/* Fit / Overlap / Practicality chips */}
        {reasons.length > 0 && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {reasons.map((r, idx) => (
              <span
                key={idx}
                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  r.type === "good"
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200/70"
                    : "bg-[#F5EFE5] text-[#7A6238] border border-[#E2D6C1]"
                }`}
              >
                {r.text}
              </span>
            ))}
          </div>
        )}
      </div>
      {isSelected && <Check className="h-4 w-4 shrink-0 text-[#1B3A2D] mt-0.5" />}
    </button>
  );
}
