"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  UtensilsCrossed,
  ThumbsUp,
  ShoppingBasket,
  Wine,
  Sparkles,
  Users,
  Plus,
  Trash2,
  ChefHat,
  CheckCircle2,
  Cloud,
  HardDrive,
  Clock,
  Scale,
  Wand2,
  RotateCcw,
  Pencil,
  ExternalLink,
  Flame,
  Pin,
  Columns3,
  List,
  Snowflake,
} from "lucide-react";
import {
  CourseSlot,
  CourseType,
  ExtraGroceryItem,
  KerstraakState,
  MealId,
  Recipe,
  VoteValue,
} from "@/lib/types";
import {
  ALL_RECIPES,
  createDefaultState2026,
  DEFAULT_EXTRA_GROCERIES,
} from "@/data/recipes";
import { analyzeMealFlow, getRecipeProfile } from "@/lib/scoring";
import { RecipeModal } from "./RecipeModal";
import { SlotEditModal } from "./SlotEditModal";
import { DesktopMenuBoard } from "./DesktopMenuBoard";
import { VotingBoardView } from "./VotingBoardView";
import { CookingModeView } from "./CookingModeView";
import { ShoppingListView } from "./ShoppingListView";
import { WineCardView } from "./WineCardView";
import { AiChefDrawer } from "./AiChefDrawer";
import { DishThumb } from "./DishThumb";
import { AddDishModal } from "./AddDishModal";
import { FestiveBackdrop, FestiveHeaderGarland } from "./FestiveDecor";

type ActiveTab = "vote" | "menu" | "cook" | "shopping" | "wine";

const ADDABLE_SLOT_PRESETS: { label: string; allowedCourses: CourseType[] }[] = [
  { label: "Extra Hapje / Amuse", allowedCourses: ["hapje", "amuse"] },
  { label: "Extra Voorgerecht / Soep", allowedCourses: ["voor", "soep"] },
  { label: "Extra Tussengerecht", allowedCourses: ["tussen", "voor"] },
  { label: "Spoom", allowedCourses: ["spoom"] },
  { label: "Extra Hoofdgerecht", allowedCourses: ["hoofd"] },
  { label: "Extra Bijgerecht", allowedCourses: ["bij"] },
  { label: "Extra Dessert", allowedCourses: ["na"] },
];

export function KerstraakApp() {
  const [state, setState] = useState<KerstraakState>(() =>
    createDefaultState2026()
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>("menu");
  const [activeMealId, setActiveMealId] = useState<MealId>("kerstavond");
  const [cookTarget, setCookTarget] = useState<{
    mealId: MealId;
    slotId?: string | null;
  }>({ mealId: "kerstavond", slotId: null });
  const [showMobileProfileMenu, setShowMobileProfileMenu] = useState(false);
  const [currentUser, setCurrentUser] = useState<string>("Lou");
  const [showIdentityModal, setShowIdentityModal] = useState(false);
  const [customUserName, setCustomUserName] = useState("");
  const [storageMode, setStorageMode] = useState<"supabase" | "local">("local");
  const [geminiEnabled, setGeminiEnabled] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">(
    "idle"
  );
  const [newGuestName, setNewGuestName] = useState("");
  const [showAddGuest, setShowAddGuest] = useState(false);
  const [showAddSlot, setShowAddSlot] = useState(false);
  const [showAddDishModal, setShowAddDishModal] = useState(false);
  const [snowEnabled, setSnowEnabled] = useState(true);
  const [aiOpen, setAiOpen] = useState(false);
  const [menuViewMode, setMenuViewMode] = useState<"board" | "day">("day");
  const [isHydrated, setIsHydrated] = useState(false);
  const [editingTarget, setEditingTarget] = useState<{
    mealId: MealId;
    slotId: string;
  } | null>(null);
  const [inspectedRecipe, setInspectedRecipe] = useState<{
    recipe: Recipe;
    guestCount: number;
    mealTitle?: string;
    mealId?: MealId;
    slotId?: string;
  } | null>(null);

  const hydratedRef = useRef(false);
  const lastServerUpdatedAtRef = useRef<string | undefined>(undefined);
  const isSavingRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // #8 Smart date-based initial tab & meal on mount
  useEffect(() => {
    const now = new Date();
    const month = now.getMonth() + 1; // 12 = Dec
    const day = now.getDate();
    const hour = now.getHours();
    if (month === 12 && day === 24) {
      setActiveTab("cook");
      setActiveMealId("kerstavond");
      setCookTarget({ mealId: "kerstavond", slotId: null });
    } else if (month === 12 && day === 25) {
      const m: MealId = hour < 14 ? "kerstdag1_brunch" : "kerstdag1_diner";
      setActiveTab("cook");
      setActiveMealId(m);
      setCookTarget({ mealId: m, slotId: null });
    } else if (month === 12 && day === 26) {
      const m: MealId = hour < 13 ? "kerstdag2_ontbijt" : "kerstdag2_diner";
      setActiveTab("cook");
      setActiveMealId(m);
      setCookTarget({ mealId: m, slotId: null });
    } else if (month === 12 && day === 23) {
      setActiveTab("menu");
      setActiveMealId("kerstavond");
    }
  }, []);

  // Restore chosen identity from localStorage; prompt on first visit!
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("kerstraak-user");
      if (saved) {
        setCurrentUser(saved);
      } else {
        setShowIdentityModal(true);
      }
    } catch {
      setShowIdentityModal(true);
    }
  }, []);

  function handleChangeUser(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    setCurrentUser(trimmed);
    setShowIdentityModal(false);
    setCustomUserName("");
    try {
      window.localStorage.setItem("kerstraak-user", trimmed);
    } catch {
      // ignore
    }
  }

  // Initial load from /api/state
  useEffect(() => {
    let active = true;
    fetch("/api/state")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.state?.meals) {
          lastServerUpdatedAtRef.current = data.state.updatedAt;
          setState({
            ...createDefaultState2026(),
            ...data.state,
            votes: data.state.votes || {},
            fixedRecipeIds: data.state.fixedRecipeIds || [
              "ies-knospuree",
              "arch-buche-mary-berry",
              "fiona-jiaozi-lam-selderij-wortel",
            ],
            extraGroceries:
              data.state.extraGroceries !== undefined
                ? data.state.extraGroceries
                : DEFAULT_EXTRA_GROCERIES,
          });
        }
        if (data?.storageMode) setStorageMode(data.storageMode);
        setGeminiEnabled(Boolean(data?.geminiEnabled));
        hydratedRef.current = true;
        setIsHydrated(true);
      })
      .catch((err) => {
        console.error("Could not load state:", err);
        hydratedRef.current = true;
        setIsHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // #4 Gentle background sync every 15s so phones/iPads stay live in sync without clobbering
  useEffect(() => {
    const interval = setInterval(async () => {
      if (!hydratedRef.current || isSavingRef.current) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      try {
        const res = await fetch("/api/state", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const remoteUpdatedAt = data?.state?.updatedAt as string | undefined;
        if (
          remoteUpdatedAt &&
          remoteUpdatedAt !== lastServerUpdatedAtRef.current &&
          !isSavingRef.current
        ) {
          lastServerUpdatedAtRef.current = remoteUpdatedAt;
          setState({
            ...createDefaultState2026(),
            ...data.state,
            votes: data.state.votes || {},
            fixedRecipeIds: data.state.fixedRecipeIds || [
              "ies-knospuree",
              "arch-buche-mary-berry",
              "fiona-jiaozi-lam-selderij-wortel",
            ],
            extraGroceries:
              data.state.extraGroceries !== undefined
                ? data.state.extraGroceries
                : DEFAULT_EXTRA_GROCERIES,
          });
        }
      } catch {
        // Ignore transient network hiccups
      }
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const persistState = useCallback((nextState: KerstraakState) => {
    if (!hydratedRef.current) return;
    isSavingRef.current = true;
    setSaveStatus("saving");
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/state", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            state: nextState,
            baseUpdatedAt: lastServerUpdatedAtRef.current,
          }),
        });
        if (res.ok) {
          const d = await res.json();
          if (d.storageMode) setStorageMode(d.storageMode);
          if (d.updatedAt) lastServerUpdatedAtRef.current = d.updatedAt;
          setSaveStatus("saved");
          setTimeout(() => setSaveStatus("idle"), 1600);
        }
      } catch (e) {
        console.error("Save failed:", e);
        setSaveStatus("idle");
      } finally {
        isSavingRef.current = false;
      }
    }, 300);
  }, []);

  const updateState = useCallback(
    (updater: (prev: KerstraakState) => KerstraakState) => {
      setState((prev) => {
        const next = updater(prev);
        persistState(next);
        return next;
      });
    },
    [persistState]
  );

  const allRecipes = useMemo(() => {
    const overrides = state.recipeOverrides || {};
    const builtInIds = new Set(ALL_RECIPES.map((r) => r.id));
    const uniqueCustom = (state.customRecipes || []).filter(
      (r) => !builtInIds.has(r.id)
    );
    return [...ALL_RECIPES, ...uniqueCustom].map((r) =>
      overrides[r.id] ? { ...r, ...overrides[r.id], id: r.id } : r
    );
  }, [state.customRecipes, state.recipeOverrides]);
  const recipeMap = useMemo(
    () => new Map(allRecipes.map((r) => [r.id, r])),
    [allRecipes]
  );

  const activeMeal = useMemo(
    () => state.meals.find((m) => m.id === activeMealId) || state.meals[0],
    [state.meals, activeMealId]
  );

  const editingMeal = useMemo(
    () =>
      editingTarget
        ? state.meals.find((m) => m.id === editingTarget.mealId) || activeMeal
        : activeMeal,
    [state.meals, editingTarget, activeMeal]
  );

  const editingSlot = useMemo(
    () =>
      editingTarget
        ? editingMeal.slots.find((s) => s.id === editingTarget.slotId) || null
        : null,
    [editingMeal, editingTarget]
  );

  const mealFlow = useMemo(
    () => analyzeMealFlow(activeMeal, allRecipes),
    [activeMeal, allRecipes]
  );

  const leonieInActiveMeal = activeMeal.guests.some(
    (g) => g.toLowerCase() === "leonie"
  );

  function handleVote(recipeId: string, value: VoteValue) {
    updateState((prev) => {
      const prevVotes = { ...(prev.votes || {}) };
      const dishVotes = { ...(prevVotes[recipeId] || {}) };
      if (dishVotes[currentUser] === value) {
        delete dishVotes[currentUser];
      } else {
        dishVotes[currentUser] = value;
      }
      prevVotes[recipeId] = dishVotes;
      return { ...prev, votes: prevVotes };
    });
  }

  function handleToggleFixed(recipeId: string) {
    updateState((prev) => {
      const current = prev.fixedRecipeIds || [];
      const exists = current.includes(recipeId);
      return {
        ...prev,
        fixedRecipeIds: exists
          ? current.filter((id) => id !== recipeId)
          : [...current, recipeId],
      };
    });
  }

  function handleSetTentativeDay(recipeId: string, mealId: MealId | null) {
    updateState((prev) => {
      const nextDays = { ...(prev.tentativeDays || {}) };
      if (!mealId) delete nextDays[recipeId];
      else nextDays[recipeId] = mealId;
      return { ...prev, tentativeDays: nextDays };
    });
  }

  function handleAttachBookPhoto(recipeId: string, photoDataUrl: string) {
    updateState((prev) => {
      const customIdx = (prev.customRecipes || []).findIndex(
        (r) => r.id === recipeId
      );
      if (customIdx >= 0) {
        const nextCustom = [...(prev.customRecipes || [])];
        const cur = nextCustom[customIdx];
        nextCustom[customIdx] = {
          ...cur,
          imageUrl: cur.imageUrl || photoDataUrl,
          bookPhotos: [...(cur.bookPhotos || []), photoDataUrl],
        };
        return { ...prev, customRecipes: nextCustom };
      }
      const prevOverride = prev.recipeOverrides?.[recipeId] || {};
      return {
        ...prev,
        recipeOverrides: {
          ...(prev.recipeOverrides || {}),
          [recipeId]: {
            ...prevOverride,
            bookPhotos: [...(prevOverride.bookPhotos || []), photoDataUrl],
          },
        },
      };
    });
  }

  function handleAddSuggestion(recipe: Recipe) {
    updateState((prev) => ({
      ...prev,
      customRecipes: [recipe, ...(prev.customRecipes || [])],
      votes: {
        ...(prev.votes || {}),
        [recipe.id]: { [currentUser]: 1 },
      },
    }));
  }

  function toggleGuest(mealId: MealId, guestName: string) {
    updateState((prev) => ({
      ...prev,
      meals: prev.meals.map((m) => {
        if (m.id !== mealId) return m;
        const exists = m.guests.includes(guestName);
        return {
          ...m,
          guests: exists
            ? m.guests.filter((g) => g !== guestName)
            : [...m.guests, guestName],
        };
      }),
    }));
  }

  function handleAddGuest(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newGuestName.trim();
    if (!trimmed) return;
    updateState((prev) => ({
      ...prev,
      allGuests: prev.allGuests.includes(trimmed)
        ? prev.allGuests
        : [...prev.allGuests, trimmed],
      meals: prev.meals.map((m) =>
        m.id === activeMeal.id && !m.guests.includes(trimmed)
          ? { ...m, guests: [...m.guests, trimmed] }
          : m
      ),
    }));
    setNewGuestName("");
    setShowAddGuest(false);
  }

  function handleSelectDish(
    mealId: MealId,
    slotId: string,
    recipeId: string | null
  ) {
    updateState((prev) => ({
      ...prev,
      meals: prev.meals.map((m) =>
        m.id !== mealId
          ? m
          : {
              ...m,
              slots: m.slots.map((s) =>
                s.id === slotId ? { ...s, recipeId } : s
              ),
            }
      ),
    }));
  }

  function handleAssignChef(
    mealId: MealId,
    slotId: string,
    chefName: string | null
  ) {
    updateState((prev) => ({
      ...prev,
      meals: prev.meals.map((m) =>
        m.id !== mealId
          ? m
          : {
              ...m,
              slots: m.slots.map((s) =>
                s.id === slotId ? { ...s, assignedChef: chefName } : s
              ),
            }
      ),
    }));
  }

  function handleUpdateSlotWine(
    mealId: MealId,
    slotId: string,
    selectedWine: string | null,
    wineBottles?: number | null
  ) {
    updateState((prev) => ({
      ...prev,
      meals: prev.meals.map((m) =>
        m.id !== mealId
          ? m
          : {
              ...m,
              slots: m.slots.map((s) =>
                s.id === slotId
                  ? {
                      ...s,
                      selectedWine: selectedWine?.trim() || null,
                      wineBottles:
                        wineBottles === undefined ? s.wineBottles : wineBottles,
                    }
                  : s
              ),
            }
      ),
    }));
  }

  function handleUpdatePortionScale(
    mealId: MealId,
    slotId: string,
    portionScale: number
  ) {
    updateState((prev) => ({
      ...prev,
      meals: prev.meals.map((m) =>
        m.id !== mealId
          ? m
          : {
              ...m,
              slots: m.slots.map((s) =>
                s.id === slotId ? { ...s, portionScale } : s
              ),
            }
      ),
    }));
  }

  function handleMoveOrSwapSlot(
    fromMealId: MealId,
    fromSlotId: string,
    toMealId: MealId,
    toSlotId: string
  ) {
    updateState((prev) => {
      const fromMeal = prev.meals.find((m) => m.id === fromMealId);
      const toMeal = prev.meals.find((m) => m.id === toMealId);
      const fromSlot = fromMeal?.slots.find((s) => s.id === fromSlotId);
      const toSlot = toMeal?.slots.find((s) => s.id === toSlotId);
      if (!fromSlot || !toSlot) return prev;

      const srcRecipe = fromSlot.recipeId;
      const srcChef = fromSlot.assignedChef ?? null;
      const srcWine = fromSlot.selectedWine ?? null;
      const srcBottles = fromSlot.wineBottles ?? null;
      const dstRecipe = toSlot.recipeId;
      const dstChef = toSlot.assignedChef ?? null;
      const dstWine = toSlot.selectedWine ?? null;
      const dstBottles = toSlot.wineBottles ?? null;

      return {
        ...prev,
        meals: prev.meals.map((m) => {
          if (m.id !== fromMealId && m.id !== toMealId) return m;
          return {
            ...m,
            slots: m.slots.map((s) => {
              if (m.id === fromMealId && s.id === fromSlotId) {
                return {
                  ...s,
                  recipeId: dstRecipe,
                  assignedChef: dstChef,
                  selectedWine: dstWine,
                  wineBottles: dstBottles,
                };
              }
              if (m.id === toMealId && s.id === toSlotId) {
                return {
                  ...s,
                  recipeId: srcRecipe,
                  assignedChef: srcChef,
                  selectedWine: srcWine,
                  wineBottles: srcBottles,
                };
              }
              return s;
            }),
          };
        }),
      };
    });
  }

  function handleAddSlotToMeal(
    mealId: MealId,
    label: string,
    allowedCourses: CourseType[]
  ) {
    const newSlot: CourseSlot = {
      id: `${mealId}-custom-${Date.now()}`,
      label,
      allowedCourses,
      recipeId: null,
    };
    updateState((prev) => ({
      ...prev,
      meals: prev.meals.map((m) =>
        m.id === mealId ? { ...m, slots: [...m.slots, newSlot] } : m
      ),
    }));
  }

  function handleAddSlot(preset: { label: string; allowedCourses: CourseType[] }) {
    handleAddSlotToMeal(activeMeal.id, preset.label, preset.allowedCourses);
    setShowAddSlot(false);
  }

  function handleUpdateSlotMeta(
    mealId: MealId,
    slotId: string,
    label: string,
    allowedCourses: CourseType[]
  ) {
    updateState((prev) => ({
      ...prev,
      meals: prev.meals.map((m) =>
        m.id !== mealId
          ? m
          : {
              ...m,
              slots: m.slots.map((s) =>
                s.id === slotId ? { ...s, label, allowedCourses } : s
              ),
            }
      ),
    }));
  }

  function handleReorderSlot(
    mealId: MealId,
    slotId: string,
    direction: -1 | 1
  ) {
    updateState((prev) => ({
      ...prev,
      meals: prev.meals.map((m) => {
        if (m.id !== mealId) return m;
        const idx = m.slots.findIndex((s) => s.id === slotId);
        const target = idx + direction;
        if (idx < 0 || target < 0 || target >= m.slots.length) return m;
        const nextSlots = [...m.slots];
        const [moved] = nextSlots.splice(idx, 1);
        nextSlots.splice(target, 0, moved);
        return { ...m, slots: nextSlots };
      }),
    }));
  }

  function handleRemoveSlot(mealId: MealId, slotId: string) {
    updateState((prev) => ({
      ...prev,
      meals: prev.meals.map((m) =>
        m.id === mealId
          ? { ...m, slots: m.slots.filter((s) => s.id !== slotId) }
          : m
      ),
    }));
  }

  function handleUpdateNotes(mealId: MealId, notes: string) {
    updateState((prev) => ({
      ...prev,
      meals: prev.meals.map((m) => (m.id === mealId ? { ...m, notes } : m)),
    }));
  }

  function handleUpdateStartTime(mealId: MealId, dinnerStartTime: string) {
    updateState((prev) => ({
      ...prev,
      meals: prev.meals.map((m) =>
        m.id === mealId ? { ...m, dinnerStartTime } : m
      ),
    }));
  }

  function handleToggleTimelineStep(stepKey: string) {
    updateState((prev) => ({
      ...prev,
      completedTimelineSteps: {
        ...(prev.completedTimelineSteps || {}),
        [stepKey]: !prev.completedTimelineSteps?.[stepKey],
      },
    }));
  }

  function handleUpdateReviewNote(recipeId: string, note: string) {
    updateState((prev) => {
      const nextNotes = { ...(prev.reviewNotes || {}) };
      if (!note.trim()) delete nextNotes[recipeId];
      else nextNotes[recipeId] = note;
      return { ...prev, reviewNotes: nextNotes };
    });
  }

  const fixedSet = useMemo(
    () => new Set(state.fixedRecipeIds || []),
    [state.fixedRecipeIds]
  );

  const navItems: {
    id: ActiveTab;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "vote", label: "Stemmen", mobileLabel: "Stemmen", icon: ThumbsUp },
    { id: "menu", label: "Menu", mobileLabel: "Menu", icon: UtensilsCrossed },
    { id: "cook", label: "Kookmodus", mobileLabel: "Koken", icon: Flame },
    { id: "shopping", label: "Boodschappen", mobileLabel: "Lijst", icon: ShoppingBasket },
    { id: "wine", label: "Wijnkaart", mobileLabel: "Wijn", icon: Wine },
  ];

  // #29 Always reset scroll to top after switching tabs (post-render so height changes don't keep old scroll)
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeTab]);

  function switchTab(next: ActiveTab) {
    setActiveTab(next);
  }

  return (
    <div className="relative min-h-screen flex flex-col pb-16 lg:pb-0">
      <FestiveBackdrop snowEnabled={snowEnabled} />

      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-[#E5DBC9] bg-[#FAF7F2]/95 backdrop-blur-md">
        <FestiveHeaderGarland />
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1B3A2D] text-[#E5C17B] shadow-xs">
              <UtensilsCrossed className="h-4 w-4" />
              <span
                aria-hidden="true"
                className="absolute -right-1 -top-1 text-[10px] leading-none text-[#B88A38]"
              >
                ✦
              </span>
            </div>
            <h1 className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#1E1C1A] leading-none whitespace-nowrap">
              Kerstraak <span className="text-[#7C2332]">&rsquo;26</span>
            </h1>
          </div>

          {/* Center Nav (desktop) */}
          <nav className="hidden lg:flex items-center gap-1 rounded-full border border-[#E5DBC9] bg-white p-1 shrink-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                    active
                      ? "bg-[#1B3A2D] text-[#FAF7F2] shadow-xs"
                      : "text-[#5A5147] hover:bg-[#F3EDE2] hover:text-[#1E1C1A]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right actions: Desktop full controls, Mobile compact profile pill (#9) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
            {/* Desktop Identity picker */}
            <label className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[#DED4C4] bg-white px-2.5 py-1 text-xs font-semibold text-[#1B3A2D]">
              <ChefHat className="h-3.5 w-3.5 text-[#7C2332] shrink-0" />
              <select
                aria-label="Wie ben jij?"
                value={currentUser}
                onChange={(e) => handleChangeUser(e.target.value)}
                className="bg-transparent text-xs font-semibold text-[#1E1C1A] focus:outline-none cursor-pointer pr-0.5"
              >
                {state.allGuests.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>

            {/* Mobile compact profile avatar pill (#9) */}
            <button
              type="button"
              onClick={() => setShowMobileProfileMenu((v) => !v)}
              aria-label={`Profiel (${currentUser})`}
              className="sm:hidden inline-flex items-center gap-1 rounded-full border border-[#DED4C4] bg-white pl-1 pr-2 py-0.5 text-xs font-semibold text-[#1E1C1A]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1B3A2D] text-[11px] font-bold text-[#FAF7F2]">
                {currentUser.slice(0, 1).toUpperCase()}
              </span>
              <span className="max-w-[54px] truncate">{currentUser}</span>
            </button>

            {showMobileProfileMenu && (
              <div className="sm:hidden absolute right-0 top-10 z-50 w-52 rounded-2xl border border-[#E5DBC9] bg-white p-3 shadow-xl space-y-2.5 text-xs">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#8C8073]">
                    Wie ben jij?
                  </label>
                  <select
                    value={currentUser}
                    onChange={(e) => {
                      handleChangeUser(e.target.value);
                      setShowMobileProfileMenu(false);
                    }}
                    className="w-full rounded-lg border border-[#DED4C4] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-semibold text-[#1E1C1A]"
                  >
                    {state.allGuests.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setSnowEnabled((v) => !v)}
                  className="flex w-full items-center justify-between rounded-lg border border-[#EFE8DC] px-2.5 py-1.5 text-[#4A423A]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Snowflake className="h-3.5 w-3.5 text-[#B88A38]" /> Sneeuw
                  </span>
                  <span className="font-semibold text-[#1B3A2D]">
                    {snowEnabled ? "Aan" : "Uit"}
                  </span>
                </button>
                <div className="flex items-center justify-between px-1 text-[11px] text-[#7A6F63]">
                  <span>Opslag</span>
                  <span className="font-semibold text-emerald-700">
                    {storageMode === "supabase" ? "☁️ Live" : "💾 Lokaal"}
                  </span>
                </div>
              </div>
            )}

            {/* Compact Sync indicator (desktop) */}
            <span
              title={
                storageMode === "supabase"
                  ? "Verbonden met Supabase"
                  : "Lokale opslag actief"
              }
              className="hidden md:inline-flex items-center gap-1 rounded-full border border-[#E5DBC9] bg-white px-2 py-1 text-[11px] font-medium text-[#6B6156] whitespace-nowrap shrink-0"
            >
              {saveStatus === "saving" ? (
                <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
              ) : saveStatus === "saved" ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
              ) : storageMode === "supabase" ? (
                <Cloud className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <HardDrive className="h-3.5 w-3.5 text-[#8A692C]" />
              )}
              <span className="hidden xl:inline">
                {saveStatus === "saving"
                  ? "Opslaan..."
                  : saveStatus === "saved"
                  ? "Opgeslagen"
                  : storageMode === "supabase"
                  ? "Live"
                  : "Lokaal"}
              </span>
            </span>

            {/* Subtle snow toggle (desktop) */}
            <button
              type="button"
              onClick={() => setSnowEnabled((v) => !v)}
              title={snowEnabled ? "Sneeuw pauzeren" : "Sneeuw aanzetten"}
              aria-label={snowEnabled ? "Sneeuw pauzeren" : "Sneeuw aanzetten"}
              className={`hidden sm:inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors shrink-0 ${
                snowEnabled
                  ? "border-[#E5C17B] bg-[#FFFDF7] text-[#B88A38] hover:bg-[#FAF3E0]"
                  : "border-[#E5DBC9] bg-white text-[#A89E91] hover:text-[#5A5147]"
              }`}
            >
              <Snowflake className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setAiOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#7C2332] px-3 py-1.5 text-xs font-semibold text-[#FAF7F2] whitespace-nowrap shrink-0 shadow-xs hover:bg-[#611B27] transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#E5C17B] shrink-0" />
              <span className="hidden sm:inline">Chef AI &amp; MCP</span>
              <span className="sm:hidden">AI</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`relative z-20 mx-auto w-full flex-1 px-3 py-4 sm:px-6 sm:py-6 ${
          activeTab === "menu" && menuViewMode === "board"
            ? "max-w-[1440px]"
            : "max-w-6xl"
        }`}
      >
        {/* === TAB 1: STEMMEN & IDEEËN === */}
        {activeTab === "vote" && (
          <VotingBoardView
            state={state}
            allRecipes={allRecipes}
            currentUser={currentUser}
            onVote={handleVote}
            onToggleFixed={handleToggleFixed}
            onSetTentativeDay={handleSetTentativeDay}
            onAddSuggestion={handleAddSuggestion}
            onInspectRecipe={(recipe) =>
              setInspectedRecipe({ recipe, guestCount: recipe.servings })
            }
          />
        )}

        {/* === TAB 2: MENU OVERZICHT === */}
        {activeTab === "menu" && (
          <div className="space-y-4">
            {/* Desktop Board vs Single-Day Toggle (visible on lg+) */}
            <div className="hidden lg:flex items-center justify-between gap-2">
              <p className="text-xs text-[#6B6156]">
                {menuViewMode === "board"
                  ? "Sleep gerechten vanuit links naar een gang, of sleep tussen dagen om te wisselen. Klik op een gerecht voor het recept."
                  : "Dagoverzicht met live balans-, kookgemak- en overlap-check."}
              </p>
              <div className="inline-flex items-center gap-1 rounded-full border border-[#E5DBC9] bg-white p-1">
                <button
                  type="button"
                  onClick={() => setMenuViewMode("board")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    menuViewMode === "board"
                      ? "bg-[#1B3A2D] text-white"
                      : "text-[#5A5147] hover:bg-[#F3EDE2]"
                  }`}
                >
                  <Columns3 className="h-3.5 w-3.5" /> Bord (Drag &amp; Drop)
                </button>
                <button
                  type="button"
                  onClick={() => setMenuViewMode("day")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    menuViewMode === "day"
                      ? "bg-[#1B3A2D] text-white"
                      : "text-[#5A5147] hover:bg-[#F3EDE2]"
                  }`}
                >
                  <List className="h-3.5 w-3.5" /> Per dag
                </button>
              </div>
            </div>

            {/* Desktop Multi-Column Drag & Drop Board */}
            {menuViewMode === "board" && (
              <div className="hidden lg:block">
                <DesktopMenuBoard
                  state={state}
                  allRecipes={allRecipes}
                  currentUser={currentUser}
                  onAddSuggestion={handleAddSuggestion}
                  onDropRecipeToSlot={(mealId, slotId, recipeId) =>
                    handleSelectDish(mealId, slotId, recipeId)
                  }
                  onMoveOrSwapSlot={handleMoveOrSwapSlot}
                  onClearSlot={(mealId, slotId) =>
                    handleSelectDish(mealId, slotId, null)
                  }
                  onToggleGuest={toggleGuest}
                  onOpenSlotEdit={(mealId, slotId) =>
                    setEditingTarget({ mealId, slotId })
                  }
                  onInspectRecipe={(recipe, guestCount, mealTitle) =>
                    setInspectedRecipe({ recipe, guestCount, mealTitle })
                  }
                  onAddSlotToMeal={handleAddSlotToMeal}
                  onReorderSlot={handleReorderSlot}
                />
              </div>
            )}

            {/* Mobile/Tablet (always) + Desktop Single-Day View */}
            <div className={menuViewMode === "board" ? "lg:hidden space-y-4" : "space-y-4"}>
            {/* Compact Mobile-Friendly Horizontal Day Switcher */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
              {state.meals.map((meal) => {
                const isSelected = meal.id === activeMeal.id;
                const filledSlots = meal.slots.filter((s) => s.recipeId).length;
                return (
                  <button
                    key={meal.id}
                    type="button"
                    onClick={() => setActiveMealId(meal.id)}
                    className={`shrink-0 inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all ${
                      isSelected
                        ? "border-[#1B3A2D] bg-[#1B3A2D] text-[#FAF7F2] shadow-xs"
                        : "border-[#E5DBC9] bg-white text-[#1E1C1A] hover:border-[#1B3A2D]/40"
                    }`}
                  >
                    <span>{meal.shortTitle || meal.title}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                        isSelected
                          ? "bg-white/20 text-[#E5C17B]"
                          : "bg-[#F3EDE2] text-[#5A5147]"
                      }`}
                    >
                      {meal.guests.length}p ·{" "}
                      {isHydrated ? `${filledSlots}/${meal.slots.length}` : "…"}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Meal Overview Card */}
            <div className="rounded-3xl border border-[#E5DBC9] bg-white shadow-xs overflow-hidden">
              {/* Meal Header + Guest Pills */}
              <div className="border-b border-[#EFE8DC] bg-[#FAF7F2]/80 px-4 py-4 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1E1C1A]">
                        {activeMeal.title}
                      </h2>
                      <span className="text-xs text-[#7A6F63]">
                        {activeMeal.dateLabel}
                      </span>
                      {activeMeal.isBuffet && (
                        <span className="rounded-full bg-[#7C2332]/10 px-2 py-0.5 text-[10px] font-bold text-[#7C2332]">
                          Buffet
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B3A2D]/10 px-3 py-1 text-xs font-semibold text-[#1B3A2D]">
                    <Users className="h-3.5 w-3.5" /> {activeMeal.guests.length} eters
                  </span>
                </div>

                {/* Guest Toggles */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {state.allGuests.map((guest) => {
                    const attending = activeMeal.guests.includes(guest);
                    return (
                      <button
                        key={guest}
                        type="button"
                        onClick={() => toggleGuest(activeMeal.id, guest)}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-all ${
                          attending
                            ? "bg-[#1B3A2D] text-[#FAF7F2]"
                            : "bg-white border border-[#E5DBC9] text-[#8C8073] hover:text-[#1E1C1A]"
                        }`}
                      >
                        {guest}
                      </button>
                    );
                  })}

                  {showAddGuest ? (
                    <form
                      onSubmit={handleAddGuest}
                      className="inline-flex items-center gap-1"
                    >
                      <input
                        type="text"
                        value={newGuestName}
                        onChange={(e) => setNewGuestName(e.target.value)}
                        placeholder="Naam..."
                        autoFocus
                        className="w-24 rounded-full border border-[#1B3A2D] bg-white px-2.5 py-0.5 text-xs focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-full bg-[#1B3A2D] px-2 py-0.5 text-xs font-semibold text-white"
                      >
                        OK
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowAddGuest(true)}
                      className="inline-flex items-center gap-0.5 rounded-full border border-dashed border-[#CFC4B2] px-2 py-0.5 text-xs text-[#6B6156] hover:border-[#1B3A2D]"
                    >
                      <Plus className="h-3 w-3" /> Gast
                    </button>
                  )}
                </div>
              </div>

              {/* Compact Flow / Prep / Overlap Summary */}
              <div className="grid gap-2 border-b border-[#EFE8DC] bg-[#FBF9F4] px-4 py-2.5 text-xs sm:grid-cols-3 sm:px-6">
                <div className="flex items-start gap-2">
                  <Scale
                    className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                      mealFlow.flowStatus === "warn"
                        ? "text-[#9A6A1E]"
                        : "text-[#1B3A2D]"
                    }`}
                  />
                  <span className="text-[#5A5147]">{mealFlow.flowText}</span>
                </div>
                <div className="flex items-start gap-2">
                  <Clock
                    className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                      mealFlow.prepStatus === "warn"
                        ? "text-[#9A6A1E]"
                        : "text-[#1B3A2D]"
                    }`}
                  />
                  <span className="text-[#5A5147]">{mealFlow.prepText}</span>
                </div>
                <div className="flex items-start gap-2">
                  <Wine className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#7C2332]" />
                  <span className="text-[#5A5147]">{mealFlow.synergyText}</span>
                </div>
              </div>

              {/* Clean Scannable Course Rows (NO inline dropdowns!) */}
              <div className="divide-y divide-[#F3EDE2]">
                {activeMeal.slots.map((slot) => {
                  const recipe = slot.recipeId
                    ? recipeMap.get(slot.recipeId) || null
                    : null;
                  const recipeProfile = recipe ? getRecipeProfile(recipe) : null;
                  const isFixed = recipe ? fixedSet.has(recipe.id) : false;
                  const showLeonieNote =
                    leonieInActiveMeal &&
                    recipe &&
                    (recipe.containsFishSeafood || recipe.containsOrganMeat);

                  return (
                    <div
                      key={slot.id}
                      className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 hover:bg-[#FAF7F2]/50 transition-colors"
                    >
                      {/* Left: Thumb + Course + Dish + Meta */}
                      <div className="min-w-0 flex-1 flex items-start gap-3">
                        {recipe?.imageUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setInspectedRecipe({
                                recipe,
                                guestCount: activeMeal.guests.length,
                                mealTitle: activeMeal.title,
                              })
                            }
                            className="shrink-0 overflow-hidden rounded-xl border border-[#E5DBC9] mt-0.5"
                          >
                            <DishThumb
                              src={recipe.imageUrl}
                              alt={recipe.name}
                              className="h-12 w-14 sm:h-14 sm:w-18"
                            />
                          </button>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#7C2332]">
                            {slot.label}
                          </span>
                          {slot.assignedChef ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#1B3A2D]/10 px-2 py-0.5 text-[11px] font-semibold text-[#1B3A2D]">
                              <ChefHat className="h-3 w-3" /> {slot.assignedChef}
                            </span>
                          ) : (
                            recipe && (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingTarget({
                                    mealId: activeMeal.id,
                                    slotId: slot.id,
                                  })
                                }
                                className="rounded-full border border-dashed border-[#CFC4B2] px-2 py-0.5 text-[10px] text-[#8C8073] hover:border-[#1B3A2D] hover:text-[#1B3A2D]"
                              >
                                + kok toewijzen
                              </button>
                            )
                          )}
                          {isFixed && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#B88A38]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#7E5A14]">
                              <Pin className="h-2.5 w-2.5" /> Vast
                            </span>
                          )}
                          {slot.portionScale && slot.portionScale !== 1 && (
                            <span className="rounded-full bg-[#B88A38]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#7E5A14]">
                              {slot.portionScale}× portie
                            </span>
                          )}
                        </div>

                        {recipe ? (
                          <div>
                            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setInspectedRecipe({
                                    recipe,
                                    guestCount: activeMeal.guests.length,
                                    mealTitle: activeMeal.title,
                                  })
                                }
                                className="text-left font-serif text-base sm:text-lg font-semibold text-[#1E1C1A] hover:text-[#1B3A2D]"
                              >
                                {recipe.name}
                              </button>
                              {recipe.sourceUrl && (
                                <a
                                  href={recipe.sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-0.5 text-xs font-medium text-[#1B3A2D] hover:text-[#7C2332] underline underline-offset-2"
                                >
                                  Bron <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6B6156]">
                              {recipeProfile && (
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                    recipeProfile.prepEase === "last-minute"
                                      ? "bg-[#F5EFE5] text-[#7A6238]"
                                      : "bg-emerald-50 text-emerald-800"
                                  }`}
                                >
                                  {recipeProfile.prepEase === "make-ahead"
                                    ? "Vooruit te maken"
                                    : recipeProfile.prepEase === "oven-finish"
                                    ? "Oven-finish"
                                    : "Live afmaken"}
                                </span>
                              )}
                              {(slot.selectedWine ||
                                !recipe.winePairing.primary.startsWith(
                                  "Volgt het"
                                )) && (
                                <span
                                  className={`inline-flex items-center gap-1 ${
                                    slot.selectedWine
                                      ? "rounded-full bg-[#7C2332]/10 px-2 py-0.5 font-semibold text-[#7C2332]"
                                      : "text-[#7C2332]"
                                  }`}
                                >
                                  <Wine className="h-3 w-3" />
                                  {slot.selectedWine ||
                                    recipe.winePairing.primary}
                                </span>
                              )}
                              {showLeonieNote && (
                                <span className="rounded-full bg-[#F3ECE0] px-2 py-0.5 text-[10px] font-medium text-[#7A6238]">
                                  {recipe.containsOrganMeat ? "orgaan" : "vis"} · Leonie slaat over
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingTarget({
                                mealId: activeMeal.id,
                                slotId: slot.id,
                              })
                            }
                            className="text-sm italic text-[#8C8073] hover:text-[#1B3A2D]"
                          >
                            Nog open — klik om te kiezen...
                          </button>
                        )}
                        </div>
                      </div>

                      {/* Right: Compact Edit + Delete buttons */}
                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingTarget({
                              mealId: activeMeal.id,
                              slotId: slot.id,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DED4C4] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#1B3A2D] hover:bg-[#1B3A2D] hover:text-white transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>{recipe ? "Bewerken" : "Kiezen"}</span>
                        </button>
                        {activeMeal.slots.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveSlot(activeMeal.id, slot.id)
                            }
                            title="Verwijder gang"
                            className="rounded-xl p-1.5 text-[#B3A798] hover:bg-[#F3EDE2] hover:text-[#7C2332]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Footer: Add Slot + Quick Fill + Notes */}
              <div className="border-t border-[#EFE8DC] bg-[#FAF7F2]/60 px-4 py-4 sm:px-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowAddSlot((s) => !s)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#C7B9A4] bg-white px-3 py-1.5 text-xs font-semibold text-[#4A423A] hover:border-[#1B3A2D] hover:text-[#1B3A2D]"
                    >
                      <Plus className="h-3.5 w-3.5" /> Gang toevoegen
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddDishModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B3A2D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#142D22] transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" /> Nieuw gerecht
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateState((prev) => {
                          const suggested = createDefaultState2026(true);
                          const match = suggested.meals.find(
                            (m) => m.id === activeMeal.id
                          );
                          if (!match) return prev;
                          return {
                            ...prev,
                            meals: prev.meals.map((m) =>
                              m.id === activeMeal.id
                                ? { ...m, slots: match.slots }
                                : m
                            ),
                          };
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-[#DED4C4] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1B3A2D] hover:bg-[#1B3A2D] hover:text-white transition-colors"
                    >
                      <Wand2 className="h-3.5 w-3.5" /> Suggestie vullen
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateState((prev) => {
                          const fresh = createDefaultState2026(false);
                          const match = fresh.meals.find(
                            (m) => m.id === activeMeal.id
                          );
                          if (!match) return prev;
                          return {
                            ...prev,
                            meals: prev.meals.map((m) =>
                              m.id === activeMeal.id
                                ? { ...m, slots: match.slots }
                                : m
                            ),
                          };
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E5DBC9] px-2.5 py-1.5 text-xs text-[#7A6F63] hover:bg-[#EFE8DC]"
                    >
                      <RotateCcw className="h-3 w-3" /> Reset
                    </button>
                  </div>
                </div>

                {showAddSlot && (
                  <div className="flex flex-wrap gap-1.5">
                    {ADDABLE_SLOT_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => handleAddSlot(p)}
                        className="rounded-full border border-[#DED4C4] bg-white px-3 py-1 text-xs font-medium text-[#1E1C1A] hover:bg-[#1B3A2D] hover:text-white"
                      >
                        + {p.label}
                      </button>
                    ))}
                  </div>
                )}

                <textarea
                  rows={2}
                  value={activeMeal.notes}
                  onChange={(e) =>
                    handleUpdateNotes(activeMeal.id, e.target.value)
                  }
                  placeholder={`Notities voor ${activeMeal.title}...`}
                  className="w-full rounded-xl border border-[#E5DBC9] bg-white px-3 py-2 text-xs sm:text-sm text-[#1E1C1A] placeholder-[#A89E91] focus:border-[#1B3A2D] focus:outline-none"
                />
              </div>
            </div>
            </div>
          </div>
        )}

        {/* === TAB 3: KOOKMODUS === */}
        {activeTab === "cook" && (
          <CookingModeView
            state={state}
            allRecipes={allRecipes}
            currentUser={currentUser}
            initialMealId={cookTarget.mealId}
            initialSlotId={cookTarget.slotId}
            onUpdateStartTime={handleUpdateStartTime}
            onToggleTimelineStep={handleToggleTimelineStep}
            onUpdateReviewNote={handleUpdateReviewNote}
          />
        )}

        {/* === TAB 4: BOODSCHAPPEN === */}
        {activeTab === "shopping" && (
          <ShoppingListView
            state={state}
            allRecipes={allRecipes}
            currentUser={currentUser}
            onToggleChecked={(key) =>
              updateState((prev) => ({
                ...prev,
                checkedShoppingItems: {
                  ...prev.checkedShoppingItems,
                  [key]: !prev.checkedShoppingItems[key],
                },
              }))
            }
            onTogglePantry={(key) =>
              updateState((prev) => ({
                ...prev,
                pantryItems: {
                  ...prev.pantryItems,
                  [key]: !prev.pantryItems[key],
                },
              }))
            }
            onSetPantryNote={(key, note) =>
              updateState((prev) => {
                const nextNotes = { ...(prev.pantryNotes || {}) };
                if (!note) delete nextNotes[key];
                else nextNotes[key] = note;
                return { ...prev, pantryNotes: nextNotes };
              })
            }
            onClearChecks={() =>
              updateState((prev) => ({
                ...prev,
                checkedShoppingItems: {},
              }))
            }
            onAddExtraGrocery={(item: ExtraGroceryItem) =>
              updateState((prev) => ({
                ...prev,
                extraGroceries: [...(prev.extraGroceries || []), item],
              }))
            }
            onRemoveExtraGrocery={(id: string) =>
              updateState((prev) => ({
                ...prev,
                extraGroceries: (prev.extraGroceries || []).filter(
                  (e) => e.id !== id
                ),
              }))
            }
            onInspectRecipeByName={(recipeName, mealTitle) => {
              const found = allRecipes.find((r) => r.name === recipeName);
              if (!found) return;
              const matchedMeal = state.meals.find(
                (m) => m.title === mealTitle
              );
              const matchedSlot = matchedMeal?.slots.find(
                (s) => s.recipeId === found.id
              );
              setInspectedRecipe({
                recipe: found,
                guestCount: matchedMeal
                  ? Math.round(
                      matchedMeal.guests.length *
                        (matchedSlot?.portionScale ?? 1) *
                        10
                    ) / 10
                  : found.servings,
                mealTitle: matchedMeal?.title || mealTitle,
                mealId: matchedMeal?.id,
                slotId: matchedSlot?.id,
              });
            }}
          />
        )}

        {/* === TAB 5: WIJNKAART === */}
        {activeTab === "wine" && (
          <WineCardView
            state={state}
            allRecipes={allRecipes}
            onInspectRecipe={(recipe, guestCount, mealTitle) =>
              setInspectedRecipe({ recipe, guestCount, mealTitle })
            }
            onUpdateSlotWine={handleUpdateSlotWine}
          />
        )}
      </main>

      {/* Bottom Fixed Mobile Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex lg:hidden border-t border-[#E5DBC9] bg-white/95 backdrop-blur-md px-1 py-1.5 justify-around shadow-lg">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                active ? "text-[#1B3A2D]" : "text-[#8C8073]"
              }`}
            >
              <Icon className={`h-4.5 w-4.5 ${active ? "text-[#1B3A2D]" : ""}`} />
              {item.mobileLabel}
            </button>
          );
        })}
      </nav>

      {/* Modals & Drawers */}
      <SlotEditModal
        state={state}
        meal={editingMeal}
        slot={editingSlot}
        allRecipes={allRecipes}
        currentUser={currentUser}
        onClose={() => setEditingTarget(null)}
        onSelectRecipe={(rid) =>
          editingTarget &&
          handleSelectDish(editingTarget.mealId, editingTarget.slotId, rid)
        }
        onAssignChef={(chef) =>
          editingTarget &&
          handleAssignChef(editingTarget.mealId, editingTarget.slotId, chef)
        }
        onToggleFixed={handleToggleFixed}
        onAddSuggestion={handleAddSuggestion}
        onUpdateWine={(wine, bottles) =>
          editingTarget &&
          handleUpdateSlotWine(
            editingTarget.mealId,
            editingTarget.slotId,
            wine,
            bottles
          )
        }
        onUpdatePortionScale={(scale) =>
          editingTarget &&
          handleUpdatePortionScale(
            editingTarget.mealId,
            editingTarget.slotId,
            scale
          )
        }
        onUpdateSlotMeta={(label, courses) =>
          editingTarget &&
          handleUpdateSlotMeta(
            editingTarget.mealId,
            editingTarget.slotId,
            label,
            courses
          )
        }
        onRemoveSlot={() =>
          editingTarget &&
          handleRemoveSlot(editingTarget.mealId, editingTarget.slotId)
        }
      />

      <AddDishModal
        open={showAddDishModal}
        onClose={() => setShowAddDishModal(false)}
        currentUser={currentUser}
        defaultCourses={["hoofd"]}
        title="Nieuw gerecht toevoegen"
        submitLabel="Toevoegen aan menu-opties"
        onCreateRecipe={handleAddSuggestion}
      />

      <RecipeModal
        recipe={
          inspectedRecipe
            ? recipeMap.get(inspectedRecipe.recipe.id) || inspectedRecipe.recipe
            : null
        }
        guestCount={inspectedRecipe?.guestCount ?? 6}
        mealTitle={inspectedRecipe?.mealTitle}
        reviewNote={
          inspectedRecipe
            ? state.reviewNotes?.[inspectedRecipe.recipe.id] || ""
            : ""
        }
        onUpdateReviewNote={handleUpdateReviewNote}
        onAttachBookPhoto={handleAttachBookPhoto}
        onStartCooking={
          inspectedRecipe
            ? () => {
                // Find the meal & slot containing this recipe (if not already passed)
                let targetMealId = inspectedRecipe.mealId;
                let targetSlotId = inspectedRecipe.slotId;
                if (!targetMealId || !targetSlotId) {
                  for (const m of state.meals) {
                    const match = m.slots.find(
                      (s) => s.recipeId === inspectedRecipe.recipe.id
                    );
                    if (match) {
                      targetMealId = m.id;
                      targetSlotId = match.id;
                      break;
                    }
                  }
                }
                if (targetMealId) {
                  setCookTarget({
                    mealId: targetMealId,
                    slotId: targetSlotId || null,
                  });
                }
                setInspectedRecipe(null);
                switchTab("cook");
              }
            : undefined
        }
        onClose={() => setInspectedRecipe(null)}
      />

      <AiChefDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        state={state}
        allRecipes={allRecipes}
        geminiEnabled={geminiEnabled}
      />

      {/* First-visit "Wie ben jij?" identity picker popup */}
      {showIdentityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-3xl border border-[#E5DBC9] bg-[#FAF7F2] p-6 shadow-2xl space-y-5">
            <div className="text-center space-y-1.5">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1B3A2D] text-[#E5C17B]">
                <UtensilsCrossed className="h-5 w-5" />
              </div>
              <h2 className="font-serif text-2xl font-semibold text-[#1E1C1A]">
                Welkom bij Kerstraak &rsquo;26
              </h2>
              <p className="text-xs text-[#6B6156]">
                Kies even wie je bent voor het stemmen, ideeën voorstellen en de kookmodus (geen wachtwoord nodig).
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {state.allGuests.map((guest) => (
                <button
                  key={guest}
                  type="button"
                  onClick={() => handleChangeUser(guest)}
                  className="rounded-full border border-[#DED4C4] bg-white px-4 py-2 text-sm font-semibold text-[#1E1C1A] shadow-2xs hover:border-[#1B3A2D] hover:bg-[#1B3A2D] hover:text-white transition-all"
                >
                  {guest}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!customUserName.trim()) return;
                const name = customUserName.trim();
                updateState((prev) => ({
                  ...prev,
                  allGuests: prev.allGuests.includes(name)
                    ? prev.allGuests
                    : [...prev.allGuests, name],
                }));
                handleChangeUser(name);
              }}
              className="flex items-center gap-2 border-t border-[#E5DBC9] pt-4"
            >
              <input
                type="text"
                value={customUserName}
                onChange={(e) => setCustomUserName(e.target.value)}
                placeholder="Staat je naam er niet bij? Typ hem hier..."
                className="flex-1 rounded-xl border border-[#DED4C4] bg-white px-3 py-2 text-xs text-[#1E1C1A] focus:border-[#1B3A2D] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!customUserName.trim()}
                className="rounded-xl bg-[#1B3A2D] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40"
              >
                Doorgaan
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
