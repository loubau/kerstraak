"use client";

import React, { useMemo, useState } from "react";
import {
  X,
  Search,
  Sparkles,
  Leaf,
  Check,
  Wine,
  ExternalLink,
  ChefHat,
  Pin,
  Trash2,
  Plus,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { CourseSlot, CourseType, KerstraakState, MealPlan, Recipe } from "@/lib/types";
import { rankRecipesForSlot } from "@/lib/scoring";
import { matchesRecipeQuery } from "@/lib/search";
import { useBodyScrollLock } from "@/lib/use-scroll-lock";
import { AddDishModal } from "./AddDishModal";

interface SlotEditModalProps {
  state: KerstraakState;
  meal: MealPlan;
  slot: CourseSlot | null;
  allRecipes: Recipe[];
  currentUser: string;
  onClose: () => void;
  onSelectRecipe: (recipeId: string | null) => void;
  onAssignChef: (chefName: string | null) => void;
  onToggleFixed: (recipeId: string) => void;
  onAddSuggestion: (recipe: Recipe) => void;
  onUpdateWine?: (selectedWine: string | null, wineBottles?: number | null) => void;
  onUpdatePortionScale?: (scale: number) => void;
  onUpdateSlotMeta?: (label: string, allowedCourses: CourseType[]) => void;
  onRemoveSlot?: () => void;
}

const CORE_CHEFS = ["Lou", "Ies", "Tom", "Maxim", "Fiona", "Leonie", "Samen"];

const SLOT_TYPE_PRESETS: { label: string; courses: CourseType[] }[] = [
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

export function SlotEditModal({
  state,
  meal,
  slot,
  allRecipes,
  currentUser,
  onClose,
  onSelectRecipe,
  onAssignChef,
  onToggleFixed,
  onAddSuggestion,
  onUpdateWine,
  onUpdatePortionScale,
  onUpdateSlotMeta,
  onRemoveSlot,
}: SlotEditModalProps) {
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"all" | "voted" | "2026" | "archive">("all");
  const [showAddDishModal, setShowAddDishModal] = useState(false);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);

  useBodyScrollLock(Boolean(slot));

  const ranked = useMemo(() => {
    if (!slot) return [];
    const allRanked = rankRecipesForSlot(state, meal, slot, allRecipes);
    const q = query.trim().toLowerCase();
    const fixedSet = new Set(state.fixedRecipeIds || []);

    return allRanked.filter((rec) => {
      const r = rec.recipe;
      const rv = state.votes?.[r.id] || {};
      const ups = Object.values(rv).filter((v) => v === 1).length;
      if (sourceFilter === "voted" && !fixedSet.has(r.id) && ups === 0 && !r.isUserSuggestion) {
        return false;
      }
      if (sourceFilter === "2026" && !r.isNew2026 && !r.isSignatureAnchor && !r.isUserSuggestion) {
        return false;
      }
      if (sourceFilter === "archive" && (r.isNew2026 || r.isSignatureAnchor || r.isUserSuggestion)) {
        return false;
      }
      if (!q) return true;
      return matchesRecipeQuery(r, q);
    });
  }, [state, meal, slot, allRecipes, query, sourceFilter]);

  if (!slot) return null;

  const leonieAttending = meal.guests.some((g) => g.toLowerCase() === "leonie");
  const currentRecipe = slot.recipeId
    ? allRecipes.find((r) => r.id === slot.recipeId) || null
    : null;
  const isCurrentFixed = currentRecipe
    ? (state.fixedRecipeIds || []).includes(currentRecipe.id)
    : false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center bg-[#FAF7F2] sm:bg-black/45 sm:p-4 sm:backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex h-[100dvh] sm:h-[85dvh] w-full max-w-2xl flex-col overflow-hidden sm:rounded-3xl sm:border sm:border-[#E5DBC9] bg-[#FAF7F2] pb-[env(safe-area-inset-bottom)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E5DBC9] bg-white px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#7C2332]">
              {meal.title} · {slot.label}
            </p>
            <h3 className="font-serif text-xl font-semibold text-[#1E1C1A]">
              Gerecht &amp; kok kiezen
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[#6B6156] hover:bg-[#EFE8DC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Slot Name / Type + Chef Assignment & Fixed Strip (collapsible on mobile so dish list gets 600px!) */}
        <div className="border-b border-[#EFE8DC] bg-[#FAF7F2] px-4 py-2.5 sm:px-5 sm:py-3 space-y-2.5">
          {/* Mobile summary toggle */}
          <button
            type="button"
            onClick={() => setMobileSettingsOpen((v) => !v)}
            className="sm:hidden flex w-full items-center justify-between gap-2 rounded-xl border border-[#DED4C4] bg-white px-3 py-2 text-xs text-[#1E1C1A]"
          >
            <span className="truncate text-left">
              <strong>Instellingen:</strong>{" "}
              {slot.assignedChef ? slot.assignedChef : "Geen kok"} ·{" "}
              {slot.portionScale && slot.portionScale !== 1
                ? `${slot.portionScale}×`
                : "1×"}
              {slot.selectedWine ? ` · 🍷 ${slot.selectedWine}` : ""}
            </span>
            {mobileSettingsOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[#6B6156]" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#6B6156]" />
            )}
          </button>

          <div
            className={`${
              mobileSettingsOpen ? "block" : "hidden"
            } sm:block space-y-2.5`}
          >
          {onUpdateSlotMeta && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={slot.label}
                  onChange={(e) =>
                    onUpdateSlotMeta(e.target.value, slot.allowedCourses)
                  }
                  placeholder="Naam van de gang..."
                  className="flex-1 rounded-lg border border-[#DED4C4] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E1C1A] focus:border-[#1B3A2D] focus:outline-none"
                />
                {onRemoveSlot && meal.slots.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      onRemoveSlot();
                      onClose();
                    }}
                    title="Verwijder deze gang"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5DBC9] bg-white px-2 py-1 text-[11px] font-medium text-[#7C2332] hover:bg-[#7C2332] hover:text-white transition-colors"
                  >
                    <Trash2 className="h-3 w-3" /> Verwijder
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {SLOT_TYPE_PRESETS.map((p) => {
                  const active =
                    slot.allowedCourses[0] === p.courses[0] &&
                    slot.allowedCourses.length === p.courses.length;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => onUpdateSlotMeta(p.label, p.courses)}
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors ${
                        active
                          ? "bg-[#7C2332] text-white"
                          : "bg-white border border-[#DED4C4] text-[#6B6156] hover:border-[#7C2332]"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5A5147] mr-1">
              <ChefHat className="h-3.5 w-3.5" /> Wie maakt dit:
            </span>
            {CORE_CHEFS.map((chef) => {
              const active = slot.assignedChef === chef;
              return (
                <button
                  key={chef}
                  type="button"
                  onClick={() => onAssignChef(active ? null : chef)}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#1B3A2D] text-white"
                      : "bg-white border border-[#DED4C4] text-[#5A5147] hover:border-[#1B3A2D]"
                  }`}
                >
                  {chef}
                </button>
              );
            })}
          </div>

          {onUpdatePortionScale && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-[#5A5147] mr-1">
                Portie:
              </span>
              {(
                [
                  { value: 1, label: "Vol (1×)" },
                  { value: 0.75, label: "¾ gang" },
                  { value: 0.6, label: "Klein (0,6×)" },
                  { value: 0.5, label: "Half (½×)" },
                  { value: 1.5, label: "Extra (1,5×)" },
                ] as const
              ).map((opt) => {
                const active = (slot.portionScale ?? 1) === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdatePortionScale(opt.value)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                      active
                        ? "bg-[#1B3A2D] text-white"
                        : "bg-white border border-[#DED4C4] text-[#5A5147] hover:border-[#1B3A2D]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}

          {onUpdateWine && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#7C2332] shrink-0">
                  <Wine className="h-3.5 w-3.5" /> Wijn:
                </span>
                <input
                  type="text"
                  value={slot.selectedWine || ""}
                  onChange={(e) =>
                    onUpdateWine(e.target.value || null, slot.wineBottles ?? null)
                  }
                  placeholder={
                    currentRecipe &&
                    !currentRecipe.winePairing.primary.startsWith("Volgt het")
                      ? `Suggestie: ${currentRecipe.winePairing.primary}`
                      : "Eigen fles of wijn..."
                  }
                  className="flex-1 rounded-lg border border-[#DED4C4] bg-white px-2.5 py-1 text-xs text-[#1E1C1A] focus:border-[#7C2332] focus:outline-none"
                />
                {slot.selectedWine && (
                  <button
                    type="button"
                    onClick={() => onUpdateWine(null, null)}
                    title="Wis gekozen wijn (terug naar suggestie)"
                    className="rounded-lg p-1 text-[#8C8073] hover:bg-[#EFE8DC] hover:text-[#7C2332]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {currentRecipe &&
                !currentRecipe.winePairing.primary.startsWith("Volgt het") &&
                !currentRecipe.winePairing.primary.startsWith("Nog te bepalen") && (
                  <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                    {[
                      currentRecipe.winePairing.primary,
                      ...(currentRecipe.winePairing.alternatives || []),
                    ].map((sug) => {
                      const active = slot.selectedWine === sug;
                      return (
                        <button
                          key={sug}
                          type="button"
                          onClick={() =>
                            onUpdateWine(
                              active ? null : sug,
                              slot.wineBottles ?? null
                            )
                          }
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors ${
                            active
                              ? "bg-[#7C2332] text-white"
                              : "bg-white border border-[#DED4C4] text-[#6B6156] hover:border-[#7C2332] hover:text-[#7C2332]"
                          }`}
                        >
                          {sug}
                        </button>
                      );
                    })}
                  </div>
                )}
            </div>
          )}

          {currentRecipe && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E5DBC9] bg-white px-3 py-2 text-xs">
              <div className="min-w-0 truncate">
                <span className="text-[#8C8073]">Huidig: </span>
                <strong className="text-[#1E1C1A]">{currentRecipe.name}</strong>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleFixed(currentRecipe.id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                    isCurrentFixed
                      ? "bg-[#B88A38] text-white"
                      : "bg-[#F3EDE2] text-[#6B6156] hover:bg-[#EAE1D2]"
                  }`}
                >
                  <Pin className="h-3 w-3" /> {isCurrentFixed ? "Vast" : "Vastzetten"}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectRecipe(null)}
                  className="rounded-lg px-2 py-1 text-[11px] font-medium text-[#7C2332] hover:bg-[#7C2332]/10"
                >
                  Leegmaken
                </button>
              </div>
            </div>
          )}
          </div>
        </div>

        {/* Search & Filters */}
        <div className="border-b border-[#EFE8DC] bg-white px-5 py-3 space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8073]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Zoek op gerecht, Fallow, Chinees, wijn, chef..."
              className="w-full rounded-xl border border-[#DED4C4] bg-[#FAF7F2] py-2 pl-9 pr-3 text-sm focus:border-[#1B3A2D] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: "all", label: "Beste" },
                  { id: "voted", label: "Vast & 👍" },
                  { id: "2026", label: "2026" },
                  { id: "archive", label: "Archief" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSourceFilter(f.id)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                    sourceFilter === f.id
                      ? "bg-[#1B3A2D] text-white"
                      : "bg-[#F3EDE2] text-[#5A5147] hover:bg-[#E8DFD1]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowAddDishModal(true)}
              className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#1B3A2D] px-2.5 sm:px-3 py-1 text-xs font-semibold text-white hover:bg-[#142D22] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" /> Nieuw<span className="hidden sm:inline"> gerecht</span>
            </button>
          </div>
        </div>

        {/* Ranked Candidate List */}
        <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#EFE8DC] bg-white">
          {ranked.map((rec, idx) => {
            const { recipe, reasons } = rec;
            const isSelected = recipe.id === slot.recipeId;
            const leonieFlag =
              leonieAttending &&
              (recipe.containsFishSeafood || recipe.containsOrganMeat);

            return (
              <div
                key={recipe.id}
                onClick={() => {
                  onSelectRecipe(recipe.id);
                  onClose();
                }}
                className={`flex items-start justify-between gap-3 px-5 py-3.5 cursor-pointer transition-colors hover:bg-[#FAF7F2] ${
                  isSelected ? "bg-[#1B3A2D]/[0.06]" : ""
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {idx < 3 && !query && sourceFilter === "all" && (
                      <Sparkles className="h-3.5 w-3.5 text-[#B88A38] shrink-0" />
                    )}
                    <span className="font-medium text-sm text-[#1E1C1A]">
                      {recipe.name}
                    </span>
                    {recipe.isVegetarian && (
                      <Leaf className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                    )}
                    {leonieFlag && (
                      <span className="rounded bg-[#F3ECE0] px-1.5 py-0.5 text-[10px] font-medium text-[#7A6238]">
                        {recipe.containsOrganMeat ? "orgaan" : "vis"} · Leonie
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#7A6F63]">
                    <span>{recipe.chefSource}</span>
                    {!recipe.winePairing.primary.startsWith("Volgt het") && (
                      <span className="inline-flex items-center gap-1 text-[#7C2332]">
                        <Wine className="h-3 w-3" /> {recipe.winePairing.primary}
                      </span>
                    )}
                    {recipe.sourceUrl && (
                      <a
                        href={recipe.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-0.5 text-[#1B3A2D] underline underline-offset-2"
                      >
                        Bron <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                  </div>

                  {reasons.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {reasons.map((r, i) => (
                        <span
                          key={i}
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

                <div className="shrink-0 pt-0.5">
                  {isSelected ? (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#1B3A2D] text-white">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  ) : (
                    <span className="rounded-lg border border-[#DED4C4] px-2.5 py-1 text-xs font-medium text-[#5A5147]">
                      Kies
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {ranked.length === 0 && (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-[#8C8073]">
                Geen passende gerechten gevonden.
              </p>
              <button
                type="button"
                onClick={() => setShowAddDishModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B3A2D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142D22]"
              >
                <Plus className="h-3.5 w-3.5" />
                {query.trim()
                  ? `“${query.trim()}” toevoegen als nieuw gerecht`
                  : "Nieuw gerecht toevoegen"}
              </button>
            </div>
          )}
        </div>
      </div>

      <AddDishModal
        open={showAddDishModal}
        onClose={() => setShowAddDishModal(false)}
        currentUser={currentUser}
        defaultCourses={slot.allowedCourses}
        defaultName={query}
        title={`Nieuw gerecht voor ${slot.label}`}
        submitLabel="Toevoegen & kiezen"
        onCreateRecipe={(recipe) => {
          onAddSuggestion(recipe);
          onSelectRecipe(recipe.id);
          onClose();
        }}
      />
    </div>
  );
}
