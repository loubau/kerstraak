"use client";

import React, { useMemo, useRef, useState } from "react";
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
  ArrowUpDown,
  ChevronRight,
} from "lucide-react";
import { CourseType, KerstraakState, MealId, Recipe, VoteValue } from "@/lib/types";
import { COURSE_LABELS, PHOTO_SHORTLIST } from "@/data/recipes";
import {
  getCourseCoverage,
  rankRecipesForVotingPool,
  VotingPoolItem,
} from "@/lib/scoring";
import { compressRecipePhoto } from "@/lib/image-upload";
import { DishThumb } from "./DishThumb";

interface VotingBoardViewProps {
  state: KerstraakState;
  allRecipes: Recipe[];
  currentUser: string;
  onVote: (recipeId: string, value: VoteValue) => void;
  onToggleFixed: (recipeId: string) => void;
  onSetTentativeDay: (recipeId: string, mealId: MealId | null) => void;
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
  onSetTentativeDay,
  onAddSuggestion,
  onInspectRecipe,
}: VotingBoardViewProps) {
  const [query, setQuery] = useState("");
  const [bucketFilter, setBucketFilter] = useState<string>("all");
  const [onlyVoted, setOnlyVoted] = useState(false);
  const [onlyVeg, setOnlyVeg] = useState(false);
  const [onlyAsianFusion, setOnlyAsianFusion] = useState(false);
  const [eraFilter, setEraFilter] = useState<"all" | "2026" | "archive">("all");
  const [showSuggestModal, setShowSuggestModal] = useState(false);
  const [showPhotoShortlist, setShowPhotoShortlist] = useState(false);

  // Free suggestion form state
  const [newName, setNewName] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newNote, setNewNote] = useState("");
  const [newCourses, setNewCourses] = useState<CourseType[]>(["voor"]);
  const [newIsVeg, setNewIsVeg] = useState(false);
  const [newPhotos, setNewPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const coverage = useMemo(
    () => getCourseCoverage(state, allRecipes),
    [state, allRecipes]
  );

  // Compute fresh smart ranking, but NEVER jump cards live while the user is voting!
  const freshRanked = useMemo(
    () => rankRecipesForVotingPool(state, allRecipes),
    [state, allRecipes]
  );

  // Snapshot of recipe ID order — only updates on initial load or when user clicks "Herorden"
  const [orderSnapshot, setOrderSnapshot] = useState<string[] | null>(null);
  const [orderDirty, setOrderDirty] = useState(false);
  const initializedRef = useRef(false);

  // Capture initial order once recipes are available
  const effectiveOrder = useMemo(() => {
    if (orderSnapshot && orderSnapshot.length > 0) {
      // Prepend any brand-new user suggestions so newly added ideas appear immediately at top
      const snapSet = new Set(orderSnapshot);
      const brandNew = freshRanked
        .filter((i) => !snapSet.has(i.recipe.id))
        .map((i) => i.recipe.id);
      return [...brandNew, ...orderSnapshot];
    }
    return freshRanked.map((i) => i.recipe.id);
  }, [orderSnapshot, freshRanked]);

  function ensureSnapshotLocked() {
    if (!initializedRef.current || !orderSnapshot) {
      initializedRef.current = true;
      setOrderSnapshot(freshRanked.map((i) => i.recipe.id));
    }
    setOrderDirty(true);
  }

  function handleManualReorder() {
    initializedRef.current = true;
    setOrderSnapshot(freshRanked.map((i) => i.recipe.id));
    setOrderDirty(false);
  }

  const orderedItems = useMemo(() => {
    const byId = new Map<string, VotingPoolItem>(
      freshRanked.map((i) => [i.recipe.id, i])
    );
    const list: VotingPoolItem[] = [];
    for (const id of effectiveOrder) {
      const item = byId.get(id);
      if (item) list.push(item);
    }
    return list;
  }, [freshRanked, effectiveOrder]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const activeBucket = coverage.find((b) => b.id === bucketFilter);

    return orderedItems.filter((item) => {
      const r = item.recipe;
      if (
        activeBucket &&
        !r.courses.some((c) => activeBucket.courses.includes(c))
      ) {
        return false;
      }
      if (
        onlyVoted &&
        !item.isFixed &&
        item.upvoters.length === 0 &&
        !r.isUserSuggestion
      ) {
        return false;
      }
      if (onlyVeg && !r.isVegetarian) {
        return false;
      }
      if (
        onlyAsianFusion &&
        !r.styleTags.some((t) => /chinees|aziatisch|fusion|japans/i.test(t))
      ) {
        return false;
      }
      if (eraFilter === "2026" && !r.isNew2026 && !r.isUserSuggestion) {
        return false;
      }
      if (eraFilter === "archive" && (r.isNew2026 || r.isUserSuggestion)) {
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
  }, [
    orderedItems,
    coverage,
    bucketFilter,
    onlyVoted,
    onlyVeg,
    onlyAsianFusion,
    eraFilter,
    query,
  ]);

  function toggleNewCourse(c: CourseType) {
    setNewCourses((prev) =>
      prev.includes(c)
        ? prev.length > 1
          ? prev.filter((x) => x !== c)
          : prev
        : [...prev, c]
    );
  }

  async function handlePhotoFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingPhoto(true);
    try {
      const compressed = await Promise.all(
        files.slice(0, 4).map((f) => compressRecipePhoto(f))
      );
      setNewPhotos((prev) => [...prev, ...compressed].slice(0, 4));
    } catch (err) {
      console.error(err);
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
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
      imageUrl: newPhotos[0] || undefined,
      bookPhotos: newPhotos.length > 0 ? newPhotos : undefined,
      verifiedStatus: "estimated",
      styleTags: ["Eigen idee", "2026"],
      servings: 6,
      chefTip:
        newNote.trim() ||
        `Voorgesteld door ${currentUser} — ingrediënten nog aan te vullen.`,
      containsFishSeafood: false,
      containsOrganMeat: false,
      isVegetarian: newIsVeg,
      ingredients: [],
      steps: newNote.trim() ? [newNote.trim()] : ["Zie boekfoto of bronlink."],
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
    setNewPhotos([]);
    setShowSuggestModal(false);
  }

  return (
    <div className="space-y-3.5">
      {/* Compact Header, Coverage Strip & Filters */}
      <div className="rounded-2xl border border-[#E5DBC9] bg-white p-3.5 sm:p-4 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1E1C1A] leading-tight">
              Stemmen &amp; Ideeën
            </h2>
            <p className="text-[11px] sm:text-xs text-[#6B6156]">
              Stem als <strong className="text-[#1B3A2D]">{currentUser}</strong> · klik op een gerecht voor het recept. Lijst verspringt niet tijdens het stemmen.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {orderDirty && (
              <button
                type="button"
                onClick={handleManualReorder}
                className="inline-flex items-center gap-1 rounded-xl bg-[#B88A38] px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#9D732A] transition-colors"
              >
                <ArrowUpDown className="h-3.5 w-3.5" /> Herorden
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowPhotoShortlist((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#DED4C4] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium text-[#5A5147] hover:bg-[#EFE8DC]"
            >
              <Camera className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Boekfoto&rsquo;s</span> ({PHOTO_SHORTLIST.length})
            </button>
            <button
              type="button"
              onClick={() => setShowSuggestModal(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#1B3A2D] px-3 py-1.5 text-xs font-semibold text-[#FAF7F2] hover:bg-[#142D22] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" /> Eigen idee
            </button>
          </div>
        </div>

        {/* Horizontal scrollable coverage pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 -mx-1 px-1">
          <button
            type="button"
            onClick={() => setBucketFilter("all")}
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
              bucketFilter === "all"
                ? "bg-[#1B3A2D] text-white"
                : "bg-[#F3EDE2] text-[#5A5147] hover:bg-[#E8DFD1]"
            }`}
          >
            Alle ({allRecipes.length - 1})
          </button>
          {coverage.map((b) => {
            const active = bucketFilter === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setBucketFilter(active ? "all" : b.id)}
                className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium border transition-colors ${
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
                  className={`rounded-full px-1.5 text-[10px] font-bold ${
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

        {/* Search & combinable filter pills */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C8073]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Zoek op gerecht, chef, ingrediënt of wijn..."
              className="w-full rounded-xl border border-[#DED4C4] bg-[#FAF7F2] py-1.5 pl-8 pr-3 text-xs sm:text-sm text-[#1E1C1A] placeholder-[#9B9083] focus:border-[#1B3A2D] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setOnlyVoted((v) => !v)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                onlyVoted
                  ? "bg-[#7C2332] text-white"
                  : "bg-[#F3EDE2] text-[#5A5147] hover:bg-[#E8DFD1]"
              }`}
            >
              Vast &amp; 👍
            </button>
            <button
              type="button"
              onClick={() => setOnlyVeg((v) => !v)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                onlyVeg
                  ? "bg-emerald-800 text-white"
                  : "bg-[#F3EDE2] text-[#5A5147] hover:bg-[#E8DFD1]"
              }`}
            >
              Vega
            </button>
            <button
              type="button"
              onClick={() => setOnlyAsianFusion((v) => !v)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                onlyAsianFusion
                  ? "bg-[#7C2332] text-white"
                  : "bg-[#F3EDE2] text-[#5A5147] hover:bg-[#E8DFD1]"
              }`}
            >
              Chinees / Fusion
            </button>
            <button
              type="button"
              onClick={() =>
                setEraFilter((e) => (e === "2026" ? "all" : "2026"))
              }
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                eraFilter === "2026"
                  ? "bg-[#1B3A2D] text-white"
                  : "bg-[#F3EDE2] text-[#5A5147] hover:bg-[#E8DFD1]"
              }`}
            >
              Nieuw &rsquo;26
            </button>
            <button
              type="button"
              onClick={() =>
                setEraFilter((e) => (e === "archive" ? "all" : "archive"))
              }
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                eraFilter === "archive"
                  ? "bg-[#1B3A2D] text-white"
                  : "bg-[#F3EDE2] text-[#5A5147] hover:bg-[#E8DFD1]"
              }`}
            >
              Archief &rsquo;21–&rsquo;25
            </button>
            {!orderDirty && (
              <button
                type="button"
                onClick={handleManualReorder}
                title="Herorden op stemmen & overlap"
                className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#DED4C4] bg-white px-2.5 py-1 text-xs font-medium text-[#6B6156] hover:border-[#1B3A2D] hover:text-[#1B3A2D]"
              >
                <ArrowUpDown className="h-3 w-3" /> Herorden
              </button>
            )}
          </div>
        </div>

        {showPhotoShortlist && (
          <div className="rounded-xl border border-[#D9C7A3] bg-[#FBF6EC] p-3 space-y-2">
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

      {/* Compact, Obviously Clickable Dish Tiles */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const { recipe, isFixed, upvoters, downvoters } = item;
          const myVote = state.votes?.[recipe.id]?.[currentUser];

          return (
            <div
              key={recipe.id}
              className={`group rounded-2xl border bg-white p-3 transition-all flex flex-col justify-between gap-2 ${
                isFixed
                  ? "border-[#B88A38] ring-1 ring-[#B88A38]/20 bg-[#FFFDF9]"
                  : "border-[#E5DBC9] hover:border-[#1B3A2D]/40 hover:shadow-xs"
              }`}
            >
              {/* Clickable main body -> opens RecipeModal */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => onInspectRecipe(recipe)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onInspectRecipe(recipe);
                  }
                }}
                className="cursor-pointer space-y-1.5"
              >
                <div className="flex items-start gap-2.5">
                  {recipe.imageUrl && (
                    <div className="shrink-0 overflow-hidden rounded-xl border border-[#E5DBC9]">
                      <DishThumb
                        src={recipe.imageUrl}
                        alt={recipe.name}
                        className="h-16 w-20 group-hover:scale-105 transition-transform duration-200"
                      />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    {/* Compact course & status line */}
                    <div className="flex flex-wrap items-center gap-1 mb-0.5">
                      {isFixed && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#B88A38]/20 px-1.5 py-0.2 text-[9px] font-bold text-[#7E5A14]">
                          <Pin className="h-2.5 w-2.5" /> Vast
                        </span>
                      )}
                      {recipe.courses.slice(0, 2).map((c) => (
                        <span
                          key={c}
                          className="rounded-full bg-[#F3EDE2] px-1.5 py-0.2 text-[9px] font-semibold text-[#5A5147]"
                        >
                          {COURSE_LABELS[c]}
                        </span>
                      ))}
                      {recipe.isVegetarian && (
                        <Leaf className="h-3 w-3 text-emerald-700" />
                      )}
                      {(recipe.containsFishSeafood ||
                        recipe.containsOrganMeat) && (
                        <span className="rounded-full bg-[#F3ECE0] px-1.5 py-0.2 text-[9px] font-medium text-[#7A6238]">
                          {recipe.containsOrganMeat ? "orgaan" : "vis"}
                        </span>
                      )}
                    </div>

                    <h3 className="font-serif text-[15px] font-semibold text-[#1E1C1A] group-hover:text-[#1B3A2D] leading-snug line-clamp-2">
                      {recipe.name}
                    </h3>

                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#7A6F63] truncate">
                      <span className="truncate">{recipe.chefSource}</span>
                      {recipe.sourceUrl && (
                        <a
                          href={recipe.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="shrink-0 inline-flex items-center gap-0.5 font-medium text-[#1B3A2D] hover:text-[#7C2332] underline underline-offset-2"
                        >
                          Bron <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Compact overlap/need/wine pills */}
                <div className="flex flex-wrap items-center gap-1">
                  {item.fillsNeededCourse && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FBF6EC] border border-[#E3CFA8] px-1.5 py-0.2 text-[10px] font-medium text-[#7E5A14]">
                      <Sparkles className="h-2.5 w-2.5" /> {item.fillsNeededCourse}
                    </span>
                  )}
                  {item.sharedWineLabel && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#7C2332]/10 px-1.5 py-0.2 text-[10px] font-medium text-[#7C2332]">
                      <Wine className="h-2.5 w-2.5" /> {item.sharedWineLabel}
                    </span>
                  )}
                  {item.sharedIngredients.length > 0 && (
                    <span className="rounded-full bg-emerald-50 border border-emerald-200/70 px-1.5 py-0.2 text-[10px] text-emerald-800 truncate max-w-full">
                      Overlap: {item.sharedIngredients.slice(0, 2).join(", ")}
                    </span>
                  )}
                </div>
              </div>

              {/* Tentative Day Picker (only when fixed or upvoted) */}
              {(isFixed || upvoters.length > 0 || recipe.isUserSuggestion) && (
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  {state.meals.map((m) => {
                    const active = state.tentativeDays?.[recipe.id] === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          onSetTentativeDay(recipe.id, active ? null : m.id)
                        }
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors ${
                          active
                            ? "bg-[#1B3A2D] text-white"
                            : "bg-[#F5F1E8] text-[#6B6156] hover:bg-[#EAE1D2]"
                        }`}
                      >
                        {m.shortTitle || m.title}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Compact Bottom Vote + Pin + Open Recipe Row */}
              <div className="flex items-center justify-between gap-1.5 border-t border-[#F3EDE2] pt-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      ensureSnapshotLocked();
                      onVote(recipe.id, 1);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition-colors ${
                      myVote === 1
                        ? "bg-[#1B3A2D] text-white"
                        : "bg-[#F3EDE2] text-[#4A423A] hover:bg-[#1B3A2D]/15"
                    }`}
                  >
                    <ThumbsUp className="h-3 w-3" />
                    <span>{upvoters.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      ensureSnapshotLocked();
                      onVote(recipe.id, -1);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition-colors ${
                      myVote === -1
                        ? "bg-[#7C2332] text-white"
                        : "bg-[#F3EDE2] text-[#7A6F63] hover:bg-[#7C2332]/15"
                    }`}
                  >
                    <ThumbsDown className="h-3 w-3" />
                    {downvoters.length > 0 && <span>{downvoters.length}</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      ensureSnapshotLocked();
                      onToggleFixed(recipe.id);
                    }}
                    title={isFixed ? "Haal van vast af" : "Zet vast"}
                    className={`inline-flex items-center rounded-lg p-1.5 transition-colors ${
                      isFixed
                        ? "bg-[#B88A38] text-white"
                        : "bg-[#F5F1E8] text-[#8C8073] hover:text-[#1E1C1A]"
                    }`}
                  >
                    <Pin className="h-3 w-3" />
                  </button>
                </div>

                <div className="min-w-0 flex-1 flex items-center justify-end gap-1.5 text-[11px]">
                  {(upvoters.length > 0 || downvoters.length > 0) && (
                    <span className="truncate text-[#6B6156]">
                      {upvoters.length > 0 && (
                        <span className="text-[#1B3A2D] font-medium">
                          {upvoters.join(", ")}
                        </span>
                      )}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onInspectRecipe(recipe)}
                    className="shrink-0 inline-flex items-center gap-0.5 font-semibold text-[#1B3A2D] hover:text-[#7C2332]"
                  >
                    Recept <ChevronRight className="h-3.5 w-3.5" />
                  </button>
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
            className="w-full max-w-md rounded-2xl border border-[#E5DBC9] bg-[#FAF7F2] p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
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

            <div>
              <label className="block text-xs font-semibold text-[#5A5147] mb-1">
                Foto(&rsquo;s) van kookboekpagina of gerecht (optioneel, max 4)
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#C7B9A4] bg-white px-3 py-2.5 text-xs font-medium text-[#5A5147] hover:border-[#1B3A2D] hover:text-[#1B3A2D]">
                <Camera className="h-4 w-4" />
                <span>
                  {uploadingPhoto
                    ? "Foto verwerken..."
                    : "Kies of maak foto uit kookboek"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoFiles}
                  className="hidden"
                />
              </label>
              {newPhotos.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {newPhotos.map((src, idx) => (
                    <div
                      key={idx}
                      className="relative h-16 w-16 overflow-hidden rounded-lg border border-[#DED4C4]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Foto ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setNewPhotos((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="absolute right-0.5 top-0.5 rounded-full bg-black/65 p-0.5 text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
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
