"use client";

import React, { useMemo, useState } from "react";
import {
  ThumbsUp,
  ThumbsDown,
  Pin,
  Plus,
  Search,
  ExternalLink,
  Wine,
  Sparkles,
  Leaf,
  X,
  Camera,
} from "lucide-react";
import { CourseType, KerstraakState, Recipe, VoteValue } from "@/lib/types";
import { COURSE_LABELS, PHOTO_SHORTLIST } from "@/data/recipes";
import {
  getCourseCoverage,
  rankRecipesForVotingPool,
} from "@/lib/scoring";
import { DishThumb } from "./DishThumb";

interface VotingBoardViewProps {
  state: KerstraakState;
  allRecipes: Recipe[];
  currentUser: string;
  onVote: (recipeId: string, value: VoteValue) => void;
  onToggleFixed: (recipeId: string) => void;
  onAddSuggestion: (recipe: Recipe) => void;
  onInspectRecipe: (recipe: Recipe) => void;
}

const ALL_COURSE_OPTIONS: CourseType[] = [
  "hapje",
  "amuse",
  "voor",
  "soep",
  "tussen",
  "spoom",
  "hoofd",
  "bij",
  "ontbijt",
  "na",
];

export function VotingBoardView({
  state,
  allRecipes,
  currentUser,
  onVote,
  onToggleFixed,
  onAddSuggestion,
  onInspectRecipe,
}: VotingBoardViewProps) {
  const [query, setQuery] = useState("");
  const [bucketFilter, setBucketFilter] = useState<string>("all");
  const [styleFilter, setStyleFilter] = useState<
    "all" | "voted" | "fallow" | "chinese" | "2026" | "archive"
  >("all");
  const [showSuggestModal, setShowSuggestModal] = useState(false);
  const [showPhotoShortlist, setShowPhotoShortlist] = useState(false);

  // Free suggestion form state
  const [newName, setNewName] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newNote, setNewNote] = useState("");
  const [newCourses, setNewCourses] = useState<CourseType[]>(["voor"]);
  const [newIsVeg, setNewIsVeg] = useState(false);

  const coverage = useMemo(
    () => getCourseCoverage(state, allRecipes),
    [state, allRecipes]
  );

  const ranked = useMemo(
    () => rankRecipesForVotingPool(state, allRecipes),
    [state, allRecipes]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const activeBucket = coverage.find((b) => b.id === bucketFilter);

    return ranked.filter((item) => {
      const r = item.recipe;
      if (
        activeBucket &&
        !r.courses.some((c) => activeBucket.courses.includes(c))
      ) {
        return false;
      }
      if (styleFilter === "voted" && !item.isFixed && item.upvoters.length === 0 && !r.isUserSuggestion) {
        return false;
      }
      if (
        styleFilter === "fallow" &&
        !r.chefSource.toLowerCase().includes("fallow")
      ) {
        return false;
      }
      if (
        styleFilter === "chinese" &&
        !r.styleTags.some((t) =>
          /chinees|aziatisch|fusion|japans/i.test(t)
        )
      ) {
        return false;
      }
      if (styleFilter === "2026" && !r.isNew2026 && !r.isUserSuggestion) {
        return false;
      }
      if (styleFilter === "archive" && (r.isNew2026 || r.isUserSuggestion)) {
        return false;
      }
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.chefSource.toLowerCase().includes(q) ||
        r.styleTags.some((t) => t.toLowerCase().includes(q)) ||
        r.winePairing.primary.toLowerCase().includes(q) ||
        r.yearsUsed.some((y) => String(y).includes(q))
      );
    });
  }, [ranked, coverage, bucketFilter, styleFilter, query]);

  function toggleNewCourse(c: CourseType) {
    setNewCourses((prev) =>
      prev.includes(c)
        ? prev.length > 1
          ? prev.filter((x) => x !== c)
          : prev
        : [...prev, c]
    );
  }

  function handleCreateSuggestion(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const recipe: Recipe = {
      id: `idea-${Date.now()}`,
      name: trimmed,
      courses: newCourses,
      yearsUsed: [2026],
      isNew2026: true,
      isUserSuggestion: true,
      suggestedBy: currentUser,
      chefSource: `Voorstel van ${currentUser}`,
      sourceUrl: newUrl.trim() || undefined,
      verifiedStatus: "estimated",
      styleTags: ["Eigen idee", "2026"],
      servings: 6,
      chefTip: newNote.trim() || `Voorgesteld door ${currentUser} — ingrediënten nog aan te vullen.`,
      containsFishSeafood: false,
      containsOrganMeat: false,
      isVegetarian: newIsVeg,
      ingredients: [],
      steps: newNote.trim() ? [newNote.trim()] : ["Zie bronlink of overleg met de groep."],
      winePairing: {
        primary: "Nog te bepalen",
        alternatives: [],
        notes: "Vraag de Chef AI voor een passend wijnadvies.",
      },
    };
    onAddSuggestion(recipe);
    setNewName("");
    setNewUrl("");
    setNewNote("");
    setNewCourses(["voor"]);
    setNewIsVeg(false);
    setShowSuggestModal(false);
  }

  return (
    <div className="space-y-4">
      {/* Course Coverage Strip (Over/Under-occupied) */}
      <div className="rounded-2xl border border-[#E5DBC9] bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#1E1C1A]">
              Stemmen &amp; Ideeën
            </h2>
            <p className="text-xs text-[#6B6156]">
              Stem als <strong className="text-[#1B3A2D]">{currentUser}</strong> met 👍/👎, zet vaste gerechten vast met 📌 of voeg een eigen idee toe. Gesorteerd op stemmen, overlap &amp; wat het menu nog nodig heeft.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPhotoShortlist((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DED4C4] bg-[#FAF7F2] px-3 py-2 text-xs font-medium text-[#5A5147] hover:bg-[#EFE8DC]"
            >
              <Camera className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Boekfoto&rsquo;s</span> ({PHOTO_SHORTLIST.length})
            </button>
            <button
              type="button"
              onClick={() => setShowSuggestModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B3A2D] px-3.5 py-2 text-xs font-semibold text-[#FAF7F2] hover:bg-[#142D22] transition-colors"
            >
              <Plus className="h-4 w-4" /> Eigen idee
            </button>
          </div>
        </div>

        {/* Horizontal scrollable coverage pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
          <button
            type="button"
            onClick={() => setBucketFilter("all")}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              bucketFilter === "all"
                ? "bg-[#1B3A2D] text-white"
                : "bg-[#F3EDE2] text-[#5A5147] hover:bg-[#E8DFD1]"
            }`}
          >
            Alle gangen ({allRecipes.length - 1})
          </button>
          {coverage.map((b) => {
            const active = bucketFilter === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setBucketFilter(active ? "all" : b.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                  active
                    ? "bg-[#1B3A2D] text-white border-[#1B3A2D]"
                    : b.status === "under"
                    ? "bg-[#FBF6EC] text-[#7E5A14] border-[#E3CFA8] hover:bg-[#F5EAD5]"
                    : b.status === "over"
                    ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                    : "bg-white text-[#4A423A] border-[#E5DBC9] hover:bg-[#FAF7F2]"
                }`}
              >
                <span>{b.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                    active
                      ? "bg-white/20 text-white"
                      : b.status === "under"
                      ? "bg-[#E9D4AA] text-[#5C4110]"
                      : "bg-[#EFE8DC] text-[#5A5147]"
                  }`}
                >
                  {b.coveredCount}/{b.neededSlots}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & style filters */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center pt-1">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8073]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Zoek op gerecht, Fallow, Chinees, Ottolenghi, wijn..."
              className="w-full rounded-xl border border-[#DED4C4] bg-[#FAF7F2] py-2 pl-9 pr-3 text-sm text-[#1E1C1A] placeholder-[#9B9083] focus:border-[#1B3A2D] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {(
              [
                { id: "all", label: "Slim gesorteerd" },
                { id: "voted", label: "Vast & 👍" },
                { id: "fallow", label: "Fallow" },
                { id: "chinese", label: "Chinees / Fusion" },
                { id: "archive", label: "Archief '21–'25" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStyleFilter(f.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  styleFilter === f.id
                    ? "bg-[#7C2332] text-white"
                    : "bg-[#F3EDE2] text-[#5A5147] hover:bg-[#E8DFD1]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {showPhotoShortlist && (
          <div className="rounded-xl border border-[#D9C7A3] bg-[#FBF6EC] p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-serif text-sm font-semibold text-[#5C4110]">
                Boekfoto-shortlist ({PHOTO_SHORTLIST.length} pagina&rsquo;s)
              </span>
              <button
                type="button"
                onClick={() => setShowPhotoShortlist(false)}
                className="text-[#7E5A14]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {PHOTO_SHORTLIST.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-[#E7D8BC] bg-white px-2.5 py-1.5 text-[11px]"
                >
                  <span className="font-semibold text-[#1E1C1A]">
                    {item.book} ({item.page})
                  </span>
                  <div className="text-[#5A5147]">{item.dish}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Dish Voting Cards */}
      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map((item) => {
          const { recipe, isFixed, upvoters, downvoters } = item;
          const myVote = state.votes?.[recipe.id]?.[currentUser];

          return (
            <div
              key={recipe.id}
              className={`rounded-2xl border bg-white p-4 transition-all flex flex-col justify-between gap-3 ${
                isFixed
                  ? "border-[#B88A38] ring-1 ring-[#B88A38]/25 bg-[#FFFDF9]"
                  : "border-[#E5DBC9] hover:border-[#1B3A2D]/35"
              }`}
            >
              <div className="space-y-2">
                {/* Top row: tags + pin */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {isFixed && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#B88A38]/20 px-2 py-0.5 text-[10px] font-bold text-[#7E5A14]">
                        <Pin className="h-2.5 w-2.5" /> Vast
                      </span>
                    )}
                    {recipe.isUserSuggestion && (
                      <span className="rounded-full bg-[#7C2332]/10 px-2 py-0.5 text-[10px] font-semibold text-[#7C2332]">
                        Idee · {recipe.suggestedBy}
                      </span>
                    )}
                    {recipe.courses.map((c) => (
                      <span
                        key={c}
                        className="rounded-full bg-[#F3EDE2] px-2 py-0.5 text-[10px] font-medium text-[#5A5147]"
                      >
                        {COURSE_LABELS[c]}
                      </span>
                    ))}
                    {recipe.isVegetarian && (
                      <Leaf className="h-3.5 w-3.5 text-emerald-700" />
                    )}
                    {(recipe.containsFishSeafood || recipe.containsOrganMeat) && (
                      <span className="rounded-full bg-[#F3ECE0] px-2 py-0.5 text-[10px] font-medium text-[#7A6238]">
                        {recipe.containsOrganMeat ? "orgaan" : "vis"}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleFixed(recipe.id)}
                    title={isFixed ? "Haal van vast af" : "Zet vast als zekerheidje"}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                      isFixed
                        ? "bg-[#B88A38] text-white"
                        : "bg-[#F5F1E8] text-[#7A6F63] hover:bg-[#EAE1D2] hover:text-[#1E1C1A]"
                    }`}
                  >
                    <Pin className="h-3 w-3" />
                    <span className="hidden sm:inline">{isFixed ? "Vast" : "Vastzetten"}</span>
                  </button>
                </div>

                {/* Title, Chef & Dish Photo */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onInspectRecipe(recipe)}
                      className="text-left font-serif text-lg font-semibold text-[#1E1C1A] hover:text-[#1B3A2D] leading-snug"
                    >
                      {recipe.name}
                    </button>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#7A6F63]">
                      <span>{recipe.chefSource}</span>
                      {recipe.sourceUrl && (
                        <a
                          href={recipe.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-medium text-[#1B3A2D] hover:text-[#7C2332] underline underline-offset-2"
                        >
                          Bron / Video <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                  {recipe.imageUrl && (
                    <button
                      type="button"
                      onClick={() => onInspectRecipe(recipe)}
                      className="shrink-0 overflow-hidden rounded-xl border border-[#E5DBC9]"
                    >
                      <DishThumb
                        src={recipe.imageUrl}
                        alt={recipe.name}
                        className="h-18 w-24 hover:scale-105 transition-transform duration-200"
                      />
                    </button>
                  )}
                </div>

                {/* Wine + Overlap / Need pills */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {item.fillsNeededCourse && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF6EC] border border-[#E3CFA8] px-2 py-0.5 text-[10px] font-semibold text-[#7E5A14]">
                      <Sparkles className="h-2.5 w-2.5" /> Nodig: {item.fillsNeededCourse}
                    </span>
                  )}
                  {item.sharedWineLabel && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#7C2332]/10 px-2 py-0.5 text-[10px] font-medium text-[#7C2332]">
                      <Wine className="h-2.5 w-2.5" /> Match: {item.sharedWineLabel}
                    </span>
                  )}
                  {item.sharedIngredients.length > 0 && (
                    <span className="rounded-full bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                      Overlap: {item.sharedIngredients.slice(0, 3).join(", ")}
                    </span>
                  )}
                  <span className="rounded-full bg-[#F5F1E8] px-2 py-0.5 text-[10px] text-[#6B6156]">
                    {item.prepEase === "make-ahead"
                      ? "Vooruit te maken"
                      : item.prepEase === "oven-finish"
                      ? "Oven-finish"
                      : "Live afmaken"}
                  </span>
                </div>
              </div>

              {/* Bottom Vote Bar */}
              <div className="flex items-center justify-between gap-2 border-t border-[#F3EDE2] pt-2.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onVote(recipe.id, 1)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                      myVote === 1
                        ? "bg-[#1B3A2D] text-white shadow-2xs"
                        : "bg-[#F3EDE2] text-[#4A423A] hover:bg-[#1B3A2D]/15"
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    <span>{upvoters.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onVote(recipe.id, -1)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all ${
                      myVote === -1
                        ? "bg-[#7C2332] text-white shadow-2xs"
                        : "bg-[#F3EDE2] text-[#7A6F63] hover:bg-[#7C2332]/15"
                    }`}
                  >
                    <ThumbsDown className="h-3.5 w-3.5" />
                    {downvoters.length > 0 && <span>{downvoters.length}</span>}
                  </button>
                </div>

                <div className="min-w-0 flex-1 text-right text-[11px] text-[#7A6F63] truncate">
                  {upvoters.length > 0 && (
                    <span className="text-[#1B3A2D] font-medium">
                      👍 {upvoters.join(", ")}
                    </span>
                  )}
                  {upvoters.length > 0 && downvoters.length > 0 && " · "}
                  {downvoters.length > 0 && (
                    <span className="text-[#7C2332]">
                      👎 {downvoters.join(", ")}
                    </span>
                  )}
                  {upvoters.length === 0 && downvoters.length === 0 && (
                    <button
                      type="button"
                      onClick={() => onInspectRecipe(recipe)}
                      className="text-[#8C8073] hover:text-[#1B3A2D] underline underline-offset-2"
                    >
                      Bekijk recept
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Free Suggestion Modal */}
      {showSuggestModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          onClick={() => setShowSuggestModal(false)}
        >
          <form
            onSubmit={handleCreateSuggestion}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#E5DBC9] bg-[#FAF7F2] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold text-[#1E1C1A]">
                Eigen idee voorstellen
              </h3>
              <button
                type="button"
                onClick={() => setShowSuggestModal(false)}
                className="rounded-full p-1 text-[#7A6F63] hover:bg-[#EAE1D2]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5A5147] mb-1">
                Naam van het gerecht *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Bijv. Fallow's Maitake met eidooier of Gepofte prei"
                className="w-full rounded-xl border border-[#DED4C4] bg-white px-3 py-2 text-sm focus:border-[#1B3A2D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5A5147] mb-1.5">
                Voor welke gang(en) is dit mogelijk?
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_COURSE_OPTIONS.map((c) => {
                  const active = newCourses.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleNewCourse(c)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "bg-[#1B3A2D] text-white"
                          : "bg-white border border-[#DED4C4] text-[#5A5147]"
                      }`}
                    >
                      {COURSE_LABELS[c]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5A5147] mb-1">
                Bronlink / YouTube / Instagram (optioneel)
              </label>
              <input
                type="url"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://youtube.com/shorts/..."
                className="w-full rounded-xl border border-[#DED4C4] bg-white px-3 py-2 text-sm focus:border-[#1B3A2D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5A5147] mb-1">
                Korte toelichting (optioneel)
              </label>
              <textarea
                rows={2}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Waarom lekker / met welke wijn of bijgerecht..."
                className="w-full rounded-xl border border-[#DED4C4] bg-white px-3 py-2 text-sm focus:border-[#1B3A2D] focus:outline-none"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#4A423A] cursor-pointer">
              <input
                type="checkbox"
                checked={newIsVeg}
                onChange={(e) => setNewIsVeg(e.target.checked)}
                className="accent-[#1B3A2D]"
              />
              Vegetarisch gerecht
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSuggestModal(false)}
                className="rounded-xl px-4 py-2 text-xs font-medium text-[#6B6156] hover:bg-[#EFE8DC]"
              >
                Annuleren
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#1B3A2D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142D22]"
              >
                Toevoegen &amp; 👍 stemmen
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
