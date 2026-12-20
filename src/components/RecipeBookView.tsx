"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Sparkles,
  Leaf,
  Camera,
  Wine,
  BookOpen,
} from "lucide-react";
import { CourseType, Recipe } from "@/lib/types";
import { COURSE_LABELS, PHOTO_SHORTLIST } from "@/data/recipes";

interface RecipeBookViewProps {
  allRecipes: Recipe[];
  onInspectRecipe: (recipe: Recipe) => void;
}

export function RecipeBookView({
  allRecipes,
  onInspectRecipe,
}: RecipeBookViewProps) {
  const [query, setQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState<CourseType | "all">("all");
  const [onlyNew2026, setOnlyNew2026] = useState(false);
  const [leonieSafe, setLeonieSafe] = useState(false);
  const [showPhotoShortlist, setShowPhotoShortlist] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRecipes.filter((r) => {
      if (courseFilter !== "all" && !r.courses.includes(courseFilter))
        return false;
      if (onlyNew2026 && !r.isNew2026) return false;
      if (leonieSafe && (r.containsFishSeafood || r.containsOrganMeat))
        return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.chefSource.toLowerCase().includes(q) ||
        r.styleTags.some((t) => t.toLowerCase().includes(q)) ||
        r.yearsUsed.some((y) => String(y).includes(q))
      );
    });
  }, [allRecipes, query, courseFilter, onlyNew2026, leonieSafe]);

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="rounded-2xl border border-[#E5DBC9] bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#1E1C1A] flex items-center gap-2">
              <BookOpen className="h-6 w-6 text-[#1B3A2D]" />
              Kerstraak Receptenboek ({allRecipes.length})
            </h2>
            <p className="text-sm text-[#6B6156] mt-0.5">
              Alle gerechten uit 2021, 2022, 2024 &amp; 2025 + nieuwe 2026 Frans-Aziatische fusionrecepten.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPhotoShortlist((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              showPhotoShortlist
                ? "border-[#B88A38] bg-[#B88A38]/15 text-[#7E5A14]"
                : "border-[#DED4C4] bg-[#FAF7F2] text-[#5A5147] hover:bg-[#EFE8DC]"
            }`}
          >
            <Camera className="h-4 w-4" />
            Boekfoto-shortlist ({PHOTO_SHORTLIST.length})
          </button>
        </div>

        {/* Photo Shortlist Accordion */}
        {showPhotoShortlist && (
          <div className="rounded-xl border border-[#D9C7A3] bg-[#FBF6EC] p-4 space-y-3">
            <div>
              <h3 className="font-serif text-base font-semibold text-[#5C4110]">
                Shortlist boekpagina&rsquo;s om evt. te fotograferen
              </h3>
              <p className="text-xs text-[#6E5933] mt-0.5">
                Voor deze {PHOTO_SHORTLIST.length} boekreferenties zijn de ingrediënten en verhoudingen nauwkeurig gereconstrueerd op basis van chef &amp; eerdere boodschappenlijsten. Kies je één van deze gerechten voor 2026? Dan is een foto van de pagina handig om de exacte grammen te checken!
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {PHOTO_SHORTLIST.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-[#E7D8BC] bg-white px-3 py-2 text-xs"
                >
                  <div className="font-semibold text-[#1E1C1A]">
                    {item.book} <span className="text-[#8A692C]">({item.page})</span>
                  </div>
                  <div className="text-[#4A423A] font-medium">{item.dish}</div>
                  <div className="text-[#8C8073] mt-0.5">{item.reason}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Filter bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8073]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Zoek op gerecht, chef (Ottolenghi, Bijdendijk, Lindenhoff), jaar..."
              className="w-full rounded-xl border border-[#DED4C4] bg-[#FAF7F2] py-2 pl-9 pr-3 text-sm text-[#1E1C1A] placeholder-[#9B9083] focus:border-[#1B3A2D] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={courseFilter}
              onChange={(e) =>
                setCourseFilter(e.target.value as CourseType | "all")
              }
              className="rounded-xl border border-[#DED4C4] bg-[#FAF7F2] px-3 py-2 text-xs font-medium text-[#1E1C1A] focus:outline-none"
            >
              <option value="all">Alle gangen</option>
              {(Object.keys(COURSE_LABELS) as CourseType[]).map((c) => (
                <option key={c} value={c}>
                  {COURSE_LABELS[c]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setOnlyNew2026((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                onlyNew2026
                  ? "bg-[#1B3A2D] text-[#FAF7F2]"
                  : "bg-[#F3EDE2] text-[#5A5147] hover:bg-[#E8DFD1]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" /> Nieuw 2026
            </button>
            <button
              type="button"
              onClick={() => setLeonieSafe((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                leonieSafe
                  ? "bg-emerald-800 text-white"
                  : "bg-[#F3EDE2] text-[#5A5147] hover:bg-[#E8DFD1]"
              }`}
            >
              Leonie-proof
            </button>
          </div>
        </div>
      </div>

      {/* Cards grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onInspectRecipe(r)}
            className="group flex flex-col justify-between rounded-2xl border border-[#E5DBC9] bg-white p-5 text-left transition-all hover:border-[#1B3A2D]/40 hover:shadow-md"
          >
            <div>
              <div className="flex flex-wrap items-center gap-1.5 mb-2">
                {r.isNew2026 && (
                  <span className="rounded-full bg-[#1B3A2D] px-2 py-0.5 text-[10px] font-semibold text-[#FAF7F2]">
                    Nieuw 2026
                  </span>
                )}
                {r.isSignatureAnchor && (
                  <span className="rounded-full bg-[#B88A38]/20 px-2 py-0.5 text-[10px] font-semibold text-[#7E5A14]">
                    ★ {r.id.startsWith("fiona") ? "Fiona's Jiaozi" : "Ies' Knospuree"}
                  </span>
                )}
                {r.courses.slice(0, 2).map((c) => (
                  <span
                    key={c}
                    className="rounded-full bg-[#F3EDE2] px-2 py-0.5 text-[10px] font-medium text-[#5A5147]"
                  >
                    {COURSE_LABELS[c]}
                  </span>
                ))}
                {r.isVegetarian && (
                  <Leaf className="h-3.5 w-3.5 text-emerald-700" />
                )}
                {(r.containsFishSeafood || r.containsOrganMeat) && (
                  <span className="rounded-full bg-[#F3ECE0] px-2 py-0.5 text-[10px] font-medium text-[#7A6238]">
                    {r.containsOrganMeat ? "orgaan" : "vis"}
                  </span>
                )}
              </div>

              <h3 className="font-serif text-lg font-semibold text-[#1E1C1A] group-hover:text-[#1B3A2D] leading-snug">
                {r.name}
              </h3>
              <p className="mt-1 text-xs text-[#7A6F63]">{r.chefSource}</p>
              <p className="mt-2.5 text-xs text-[#4A423A] line-clamp-2 leading-relaxed">
                {r.chefTip}
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-[#F3EDE2] flex items-center justify-between gap-2 text-[11px] text-[#7C2332]">
              <span className="inline-flex items-center gap-1 truncate">
                <Wine className="h-3 w-3 shrink-0" />
                <span className="truncate">{r.winePairing.primary}</span>
              </span>
              {r.needsBookPhoto && (
                <span
                  title={`Boekreferentie: ${r.bookReference}`}
                  className="shrink-0 text-[#8A692C]"
                >
                  <Camera className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
