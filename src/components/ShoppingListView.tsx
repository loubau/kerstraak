"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  ShoppingBasket,
  PackageCheck,
  RotateCcw,
} from "lucide-react";
import { KerstraakState, Recipe, StoreCategory } from "@/lib/types";
import { buildShoppingList, STORE_CATEGORY_ORDER } from "@/lib/shopping";

interface ShoppingListViewProps {
  state: KerstraakState;
  allRecipes: Recipe[];
  onToggleChecked: (key: string) => void;
  onTogglePantry: (key: string) => void;
  onClearChecks: () => void;
}

const CATEGORY_EMOJI: Record<StoreCategory, string> = {
  "Groente & Fruit": "🥬",
  "Vlees & Gevogelte": "🥩",
  "Vis & Zeevruchten": "🐟",
  "Zuivel & Kaas": "🧈",
  "Bakkerij & Brood": "🥖",
  "Aziatische Toko": "🥢",
  "Kruideniers & Conserven": "🫙",
  "Drank & Wijn": "🍷",
};

export function ShoppingListView({
  state,
  allRecipes,
  onToggleChecked,
  onTogglePantry,
  onClearChecks,
}: ShoppingListViewProps) {
  const [selectedMealFilter, setSelectedMealFilter] = useState<string>("all");
  const [hidePantry, setHidePantry] = useState(false);
  const [copied, setCopied] = useState(false);

  const filteredState = useMemo<KerstraakState>(() => {
    if (selectedMealFilter === "all") return state;
    return {
      ...state,
      meals: state.meals.filter((m) => m.id === selectedMealFilter),
    };
  }, [state, selectedMealFilter]);

  const items = useMemo(
    () => buildShoppingList(filteredState, allRecipes),
    [filteredState, allRecipes]
  );

  const visibleItems = useMemo(
    () =>
      hidePantry ? items.filter((i) => !state.pantryItems[i.key]) : items,
    [items, hidePantry, state.pantryItems]
  );

  const grouped = useMemo(() => {
    const map = new Map<StoreCategory, typeof visibleItems>();
    for (const cat of STORE_CATEGORY_ORDER) {
      const catItems = visibleItems.filter((i) => i.category === cat);
      if (catItems.length > 0) map.set(cat, catItems);
    }
    return map;
  }, [visibleItems]);

  const totalCount = visibleItems.length;
  const checkedCount = visibleItems.filter(
    (i) => state.checkedShoppingItems[i.key]
  ).length;

  function handleCopyList() {
    const lines: string[] = [
      `KERSTRAAK ${state.year} — BOODSCHAPPENLIJST`,
      selectedMealFilter === "all"
        ? "(Alle maaltijden, automatisch geschaald op gasten)"
        : `(${state.meals.find((m) => m.id === selectedMealFilter)?.title})`,
      "",
    ];
    for (const [cat, catItems] of grouped.entries()) {
      const remaining = catItems.filter(
        (i) => !state.checkedShoppingItems[i.key] && !state.pantryItems[i.key]
      );
      if (remaining.length === 0) continue;
      lines.push(`${CATEGORY_EMOJI[cat]} ${cat.toUpperCase()}`);
      for (const it of remaining) {
        lines.push(`- ${it.displayAmount} ${it.item}`);
      }
      lines.push("");
    }
    navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-[#E5DBC9] bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#1E1C1A] flex items-center gap-2">
              <ShoppingBasket className="h-6 w-6 text-[#1B3A2D]" />
              Automatische Boodschappenlijst
            </h2>
            <p className="text-sm text-[#6B6156] mt-1">
              Alle ingrediënten worden automatisch opgeteld en geschaald op het
              aantal gasten per maaltijd.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyList}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B3A2D] px-4 py-2 text-sm font-medium text-[#FAF7F2] hover:bg-[#142D22] transition-colors"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" /> Gekopieerd!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" /> Kopieer voor WhatsApp
                </>
              )}
            </button>
            {checkedCount > 0 && (
              <button
                type="button"
                onClick={onClearChecks}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DED4C4] bg-[#FAF7F2] px-3 py-2 text-xs font-medium text-[#5A5147] hover:bg-[#EFE8DC]"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset vinkjes
              </button>
            )}
          </div>
        </div>

        {/* Meal filter & progress */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE8DC] pt-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedMealFilter("all")}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                selectedMealFilter === "all"
                  ? "bg-[#1B3A2D] text-[#FAF7F2]"
                  : "bg-[#F3EDE2] text-[#5A5147] hover:bg-[#E8DFD1]"
              }`}
            >
              Hele Kerst ({items.length})
            </button>
            {state.meals.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMealFilter(m.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  selectedMealFilter === m.id
                    ? "bg-[#1B3A2D] text-[#FAF7F2]"
                    : "bg-[#F3EDE2] text-[#5A5147] hover:bg-[#E8DFD1]"
                }`}
              >
                {m.title} ({m.guests.length}p)
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 text-xs text-[#6B6156]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hidePantry}
                onChange={(e) => setHidePantry(e.target.checked)}
                className="accent-[#1B3A2D] rounded"
              />
              Verberg &lsquo;in voorraad&rsquo;
            </label>
            <span className="font-semibold text-[#1B3A2D]">
              {checkedCount} / {totalCount} afgevinkt
            </span>
          </div>
        </div>
      </div>

      {/* Category columns */}
      <div className="grid gap-5 md:grid-cols-2">
        {Array.from(grouped.entries()).map(([category, catItems]) => (
          <div
            key={category}
            className="rounded-2xl border border-[#E5DBC9] bg-white overflow-hidden shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-[#EFE8DC] bg-[#FAF7F2] px-4 py-3">
              <h3 className="font-serif text-base font-semibold text-[#1E1C1A] flex items-center gap-2">
                <span>{CATEGORY_EMOJI[category]}</span>
                {category}
              </h3>
              <span className="text-xs font-medium text-[#7A6F63]">
                {catItems.length} items
              </span>
            </div>

            <ul className="divide-y divide-[#F5EFE5]">
              {catItems.map((it) => {
                const isChecked = Boolean(state.checkedShoppingItems[it.key]);
                const isPantry = Boolean(state.pantryItems[it.key]);
                return (
                  <li
                    key={it.key}
                    className={`flex items-start gap-3 px-4 py-3 transition-colors ${
                      isChecked || isPantry
                        ? "bg-[#FAF7F2]/70 opacity-60"
                        : "hover:bg-[#FAF7F2]/40"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleChecked(it.key)}
                      aria-label={`Vink ${it.item} af`}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        isChecked
                          ? "border-[#1B3A2D] bg-[#1B3A2D] text-white"
                          : "border-[#CFC4B2] bg-white hover:border-[#1B3A2D]"
                      }`}
                    >
                      {isChecked && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`text-sm font-medium ${
                            isChecked
                              ? "line-through text-[#8C8073]"
                              : "text-[#1E1C1A]"
                          }`}
                        >
                          {it.item}
                        </span>
                        <span className="shrink-0 rounded bg-[#F3EDE2] px-2 py-0.5 font-mono text-xs font-semibold text-[#1B3A2D]">
                          {it.displayAmount}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] text-[#8C8073] truncate">
                          {it.usedIn
                            .map((u) => `${u.mealTitle}: ${u.recipeName}`)
                            .join(" · ")}
                        </p>
                        <button
                          type="button"
                          onClick={() => onTogglePantry(it.key)}
                          title="Markeer als al in huis / voorraad"
                          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                            isPantry
                              ? "bg-[#B88A38]/20 text-[#7E5A14]"
                              : "text-[#9B9083] hover:bg-[#EFE8DC] hover:text-[#5A5147]"
                          }`}
                        >
                          <PackageCheck className="h-3 w-3" />
                          {isPantry ? "In huis" : "Al in huis?"}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
