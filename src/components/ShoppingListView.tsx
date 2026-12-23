"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  ShoppingBasket,
  PackageCheck,
  RotateCcw,
  Plus,
  Trash2,
  Sparkles,
  Pencil,
  X,
  Search,
} from "lucide-react";
import {
  ExtraGroceryItem,
  KerstraakState,
  Recipe,
  StoreCategory,
} from "@/lib/types";
import { buildShoppingList, STORE_CATEGORY_ORDER } from "@/lib/shopping";
import { normalizeSearchText } from "@/lib/search";

interface ShoppingListViewProps {
  state: KerstraakState;
  allRecipes: Recipe[];
  currentUser: string;
  onToggleChecked: (key: string) => void;
  onTogglePantry: (key: string) => void;
  onSetPantryNote: (key: string, note: string | null) => void;
  onClearChecks: () => void;
  onAddExtraGrocery: (item: ExtraGroceryItem) => void;
  onRemoveExtraGrocery: (id: string) => void;
  onInspectRecipeByName?: (recipeName: string, mealTitle: string) => void;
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

const QUICK_EXTRA_PRESETS: {
  item: string;
  amount: string;
  category: StoreCategory;
  note: string;
}[] = [
  {
    item: "Ovensnacks",
    amount: "2 dozen",
    category: "Kruideniers & Conserven",
    note: "Tijdens het koken",
  },
  {
    item: "Eieren (ontbijt)",
    amount: "12 stuks",
    category: "Zuivel & Kaas",
    note: "Ontbijt",
  },
  {
    item: "Pâté",
    amount: "1 stuk",
    category: "Vlees & Gevogelte",
    note: "Ontbijt / borrel",
  },
  {
    item: "San Daniele ham",
    amount: "2 pakjes",
    category: "Vlees & Gevogelte",
    note: "Ontbijt / borrel",
  },
  {
    item: "Goede roomboter",
    amount: "2 pakjes",
    category: "Zuivel & Kaas",
    note: "Ontbijt / tafel",
  },
  {
    item: "Clotted cream",
    amount: "1 potje",
    category: "Zuivel & Kaas",
    note: "Ontbijt / scones",
  },
  {
    item: "Lekkere jam",
    amount: "1 pot",
    category: "Kruideniers & Conserven",
    note: "Ontbijt",
  },
  {
    item: "Mousserende wijn",
    amount: "2 flessen",
    category: "Drank & Wijn",
    note: "Aperitief / borrel",
  },
  {
    item: "Olijven & nootjes",
    amount: "2 bakjes",
    category: "Kruideniers & Conserven",
    note: "Borrel",
  },
  {
    item: "Koffiebonen & kerstthee",
    amount: "1 pak",
    category: "Kruideniers & Conserven",
    note: "Ontbijt & na het diner",
  },
  {
    item: "Bruiswater / Spa Rood",
    amount: "4 flessen",
    category: "Drank & Wijn",
    note: "Aan tafel",
  },
  {
    item: "Christmas Crackers",
    amount: "1 doos",
    category: "Kruideniers & Conserven",
    note: "Kersttafel",
  },
];

export function ShoppingListView({
  state,
  allRecipes,
  currentUser,
  onToggleChecked,
  onTogglePantry,
  onSetPantryNote,
  onClearChecks,
  onAddExtraGrocery,
  onRemoveExtraGrocery,
  onInspectRecipeByName,
}: ShoppingListViewProps) {
  const [selectedMealFilter, setSelectedMealFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [hidePantry, setHidePantry] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState("");

  // Add extra form state (#22 collapsed by default so search results appear above the fold!)
  const [showAddExtra, setShowAddExtra] = useState(false);
  const [extraName, setExtraName] = useState("");
  const [extraAmount, setExtraAmount] = useState("");
  const [extraCategory, setExtraCategory] = useState<StoreCategory>(
    "Kruideniers & Conserven"
  );
  const [extraNote, setExtraNote] = useState("");

  const extraCount = (state.extraGroceries || []).length;

  const items = useMemo(() => {
    if (selectedMealFilter === "extras") {
      return buildShoppingList(
        { ...state, meals: [] },
        allRecipes,
        { includeExtras: true }
      );
    }
    if (selectedMealFilter === "all") {
      return buildShoppingList(state, allRecipes, { includeExtras: true });
    }
    return buildShoppingList(
      {
        ...state,
        meals: state.meals.filter((m) => m.id === selectedMealFilter),
      },
      allRecipes,
      { includeExtras: false }
    );
  }, [state, allRecipes, selectedMealFilter]);

  const visibleItems = useMemo(() => {
    const tokens = normalizeSearchText(searchQuery.trim())
      .split(/\s+/)
      .filter(Boolean);
    return items.filter((i) => {
      if (hidePantry && state.pantryItems[i.key]) return false;
      if (tokens.length === 0) return true;
      const haystack = normalizeSearchText(
        [
          i.item,
          i.category,
          ...i.notes,
          ...i.usedIn.map((u) => `${u.mealTitle} ${u.recipeName}`),
        ].join(" ")
      );
      return tokens.every((tok) => haystack.includes(tok));
    });
  }, [items, hidePantry, state.pantryItems, searchQuery]);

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

  const existingExtraNames = useMemo(
    () =>
      new Set(
        (state.extraGroceries || []).map((e) => e.item.trim().toLowerCase())
      ),
    [state.extraGroceries]
  );

  function handleAddExtra(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = extraName.trim();
    if (!trimmed) return;
    onAddExtraGrocery({
      id: `ext-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      item: trimmed,
      amount: extraAmount.trim() || "1×",
      category: extraCategory,
      note: extraNote.trim() || undefined,
      addedBy: currentUser,
    });
    setExtraName("");
    setExtraAmount("");
    setExtraNote("");
  }

  function handleQuickAddPreset(preset: (typeof QUICK_EXTRA_PRESETS)[number]) {
    onAddExtraGrocery({
      id: `ext-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      item: preset.item,
      amount: preset.amount,
      category: preset.category,
      note: preset.note,
      addedBy: currentUser,
    });
  }

  function handleCopyList() {
    const lines: string[] = [
      `KERSTRAAK ${state.year} — BOODSCHAPPENLIJST`,
      selectedMealFilter === "all"
        ? "(Alle maaltijden + extra's, automatisch geschaald op gasten)"
        : selectedMealFilter === "extras"
        ? "(Alleen losse extra's)"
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
        const partial = state.pantryNotes?.[it.key];
        lines.push(
          `- ${it.displayAmount} ${it.item}${partial ? ` (${partial})` : ""}`
        );
      }
      lines.push("");
    }
    navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }

  const remainingPresets = QUICK_EXTRA_PRESETS.filter(
    (p) => !existingExtraNames.has(p.item.toLowerCase())
  );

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
              aantal gasten per maaltijd — plus losse extra&rsquo;s.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddExtra((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                showAddExtra
                  ? "border-[#7C2332] bg-[#7C2332] text-white"
                  : "border-[#DED4C4] bg-[#FAF7F2] text-[#1B3A2D] hover:border-[#1B3A2D]"
              }`}
            >
              <Plus className="h-4 w-4" /> Extra toevoegen
            </button>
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
        <div className="mt-4 space-y-3 border-t border-[#EFE8DC] pt-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8073]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Zoek ingrediënt of gerecht..."
              className="w-full rounded-xl border border-[#DED4C4] bg-[#FAF7F2] py-2 pl-9 pr-8 text-sm text-[#1E1C1A] focus:border-[#1B3A2D] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#8C8073] hover:bg-[#EFE8DC]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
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
            <button
              type="button"
              onClick={() => setSelectedMealFilter("extras")}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                selectedMealFilter === "extras"
                  ? "bg-[#7C2332] text-[#FAF7F2]"
                  : "bg-[#7C2332]/10 text-[#7C2332] hover:bg-[#7C2332]/20"
              }`}
            >
              Extra&rsquo;s ({extraCount})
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
      </div>

      {/* #22 Add Extra Groceries (collapsible & auto-hidden while searching so results stay above the fold) */}
      {showAddExtra && !searchQuery.trim() && (
        <div className="rounded-2xl border border-[#E5DBC9] bg-[#FAF7F2] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="font-serif text-base font-semibold text-[#1E1C1A] flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#B88A38]" />
                Losse extra&rsquo;s toevoegen (niet op het menu)
              </h3>
              <p className="text-xs text-[#6B6156]">
                Ovensnacks voor tijdens het koken, ontbijtbeleg, goede boter, bubbels, etc.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddExtra(false)}
              className="rounded-full p-1 text-[#7A6F63] hover:bg-[#EFE8DC]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form
            onSubmit={handleAddExtra}
            className="grid gap-2 sm:grid-cols-12 items-center"
          >
            <input
              type="text"
              value={extraName}
              onChange={(e) => setExtraName(e.target.value)}
              placeholder="Bijv. Ovensnacks, San Daniele..."
              className="sm:col-span-4 rounded-xl border border-[#DED4C4] bg-white px-3 py-2 text-xs sm:text-sm text-[#1E1C1A] focus:border-[#1B3A2D] focus:outline-none"
            />
            <input
              type="text"
              value={extraAmount}
              onChange={(e) => setExtraAmount(e.target.value)}
              placeholder="Aantal (bijv. 2 pakjes)"
              className="sm:col-span-2 rounded-xl border border-[#DED4C4] bg-white px-3 py-2 text-xs sm:text-sm text-[#1E1C1A] focus:border-[#1B3A2D] focus:outline-none"
            />
            <select
              value={extraCategory}
              onChange={(e) => setExtraCategory(e.target.value as StoreCategory)}
              className="sm:col-span-3 rounded-xl border border-[#DED4C4] bg-white px-2.5 py-2 text-xs sm:text-sm text-[#1E1C1A] focus:border-[#1B3A2D] focus:outline-none"
            >
              {STORE_CATEGORY_ORDER.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_EMOJI[cat]} {cat}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={extraNote}
              onChange={(e) => setExtraNote(e.target.value)}
              placeholder="Notitie (bijv. Ontbijt)"
              className="sm:col-span-2 rounded-xl border border-[#DED4C4] bg-white px-3 py-2 text-xs sm:text-sm text-[#1E1C1A] focus:border-[#1B3A2D] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!extraName.trim()}
              className="sm:col-span-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[#1B3A2D] px-3 py-2 text-xs font-semibold text-white hover:bg-[#142D22] disabled:opacity-40 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="sm:hidden">Toevoegen</span>
            </button>
          </form>

          {remainingPresets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C8073] mr-1">
                Snel toevoegen:
              </span>
              {remainingPresets.map((preset) => (
                <button
                  key={preset.item}
                  type="button"
                  onClick={() => handleQuickAddPreset(preset)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#DED4C4] bg-white px-2.5 py-1 text-[11px] font-medium text-[#4A423A] hover:border-[#1B3A2D] hover:bg-[#1B3A2D] hover:text-white transition-colors"
                >
                  <Plus className="h-3 w-3" /> {preset.item}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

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
                const partialNote = state.pantryNotes?.[it.key] || "";
                const isEditingNote = editingNoteKey === it.key;
                const isExtra = Boolean(it.extraId);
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
                        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                          <span
                            className={`text-sm font-medium ${
                              isChecked
                                ? "line-through text-[#8C8073]"
                                : "text-[#1E1C1A]"
                            }`}
                          >
                            {it.item}
                          </span>
                          {isExtra && (
                            <span className="shrink-0 rounded-full bg-[#7C2332]/10 px-1.5 py-0.2 text-[10px] font-semibold text-[#7C2332]">
                              Extra
                            </span>
                          )}
                          {partialNote && !isPantry && !isEditingNote && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteKey(it.key);
                                setDraftNote(partialNote);
                              }}
                              title="Klik om deels-voorraad aan te passen"
                              className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-100/90 border border-amber-300/70 px-2 py-0.2 text-[10px] font-semibold text-amber-900 hover:bg-amber-200/80"
                            >
                              📦 {partialNote}
                            </button>
                          )}
                        </div>
                        <span className="shrink-0 rounded bg-[#F3EDE2] px-2 py-0.5 font-mono text-xs font-semibold text-[#1B3A2D]">
                          {it.displayAmount}
                        </span>
                      </div>
                      {/* #37 Dish labels as clean compact pills (no stray wrapping middots) */}
                      <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-[#7A6F63]">
                        {it.usedIn.map((u, idx) =>
                          !isExtra && onInspectRecipeByName ? (
                            <button
                              key={`${u.mealTitle}-${u.recipeName}-${idx}`}
                              type="button"
                              onClick={() =>
                                onInspectRecipeByName(u.recipeName, u.mealTitle)
                              }
                              className="rounded-md bg-[#FAF7F2] border border-[#EFE8DC] px-1.5 py-0.5 text-left hover:border-[#1B3A2D]/40 hover:text-[#1B3A2D] transition-colors"
                              title={`Open recept: ${u.recipeName}`}
                            >
                              {u.mealTitle}: {u.recipeName}
                            </button>
                          ) : (
                            <span
                              key={`${u.mealTitle}-${u.recipeName}-${idx}`}
                              className="rounded-md bg-[#FAF7F2] border border-[#EFE8DC] px-1.5 py-0.5"
                            >
                              {u.mealTitle}: {u.recipeName}
                            </span>
                          )
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center justify-end gap-1.5">
                          {!isPantry && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditingNote) {
                                  setEditingNoteKey(null);
                                } else {
                                  setEditingNoteKey(it.key);
                                  setDraftNote(partialNote);
                                }
                              }}
                              title="Deels al in huis (bijv. al 1 kg suiker)"
                              className={`inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap ${
                                partialNote
                                  ? "border-amber-300 bg-amber-50 text-amber-900"
                                  : "border-[#E5DBC9] bg-white text-[#7A6F63] hover:border-amber-400 hover:text-amber-900"
                              }`}
                            >
                              <Pencil className="h-2.5 w-2.5 shrink-0" />
                              Deels
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onTogglePantry(it.key)}
                            title="Markeer als volledig al in huis / voorraad"
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap ${
                              isPantry
                                ? "border-[#B88A38]/40 bg-[#B88A38]/20 text-[#7E5A14]"
                                : "border-[#E5DBC9] bg-white text-[#7A6F63] hover:border-[#B88A38] hover:bg-[#FAF7F2] hover:text-[#5A5147]"
                            }`}
                          >
                            <PackageCheck className="h-3 w-3 shrink-0" />
                            {isPantry ? "In huis" : "Al in huis?"}
                          </button>
                          {it.extraId && (
                            <button
                              type="button"
                              onClick={() => onRemoveExtraGrocery(it.extraId!)}
                              title="Verwijder extra boodschap"
                              className="rounded p-0.5 text-[#B3A798] hover:bg-[#EFE8DC] hover:text-[#7C2332]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                      </div>

                      {isEditingNote && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            onSetPantryNote(it.key, draftNote.trim() || null);
                            setEditingNoteKey(null);
                          }}
                          className="mt-2 flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={draftNote}
                            onChange={(e) => setDraftNote(e.target.value)}
                            placeholder="Wat heb je al? (bijv. al 1 kg in huis)"
                            className="flex-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs text-[#1E1C1A] focus:border-[#1B3A2D] focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-[#1B3A2D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#142D22]"
                          >
                            OK
                          </button>
                          {partialNote && (
                            <button
                              type="button"
                              onClick={() => {
                                onSetPantryNote(it.key, null);
                                setEditingNoteKey(null);
                              }}
                              title="Wis notitie"
                              className="rounded-lg p-1 text-[#8C8073] hover:bg-[#EFE8DC] hover:text-[#7C2332]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </form>
                      )}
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
