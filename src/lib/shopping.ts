import {
  AggregatedShoppingItem,
  KerstraakState,
  Recipe,
  StoreCategory,
} from "./types";

export const STORE_CATEGORY_ORDER: StoreCategory[] = [
  "Groente & Fruit",
  "Vlees & Gevogelte",
  "Vis & Zeevruchten",
  "Zuivel & Kaas",
  "Bakkerij & Brood",
  "Aziatische Toko",
  "Kruideniers & Conserven",
  "Drank & Wijn",
];

function normalizeUnit(unit: string): { canonical: string; factor: number } {
  const u = unit.trim().toLowerCase();
  if (u === "kg" || u === "kilo") return { canonical: "g", factor: 1000 };
  if (u === "g" || u === "gr" || u === "gram") return { canonical: "g", factor: 1 };
  if (u === "l" || u === "liter") return { canonical: "ml", factor: 1000 };
  if (u === "dl") return { canonical: "ml", factor: 100 };
  if (u === "cl") return { canonical: "ml", factor: 10 };
  if (u === "ml") return { canonical: "ml", factor: 1 };
  if (u === "el" || u === "eetl" || u === "eetlepel" || u === "eetlepels")
    return { canonical: "el", factor: 1 };
  if (u === "tl" || u === "theel" || u === "theelepel" || u === "theelepels")
    return { canonical: "tl", factor: 1 };
  if (u === "st" || u === "stuk" || u === "stuks" || u === "")
    return { canonical: "stuks", factor: 1 };
  return { canonical: u, factor: 1 };
}

export function formatScaledAmount(amount: number | null, unit: string): string {
  if (amount === null || Number.isNaN(amount)) {
    return unit ? unit : "naar smaak";
  }

  const { canonical } = normalizeUnit(unit);

  // Convert back to kg / L for readability
  if (canonical === "g" && amount >= 1000) {
    const kg = Math.round((amount / 1000) * 100) / 100;
    return `${kg} kg`;
  }
  if (canonical === "ml" && amount >= 1000) {
    const l = Math.round((amount / 1000) * 100) / 100;
    return `${l} L`;
  }

  // Round nicely
  const rounded =
    amount >= 50
      ? Math.round(amount / 5) * 5
      : amount >= 10
      ? Math.round(amount)
      : Math.round(amount * 4) / 4;

  const formattedNum = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2).replace(/\.?0+$/, "");

  if (canonical === "stuks") {
    return `${formattedNum}×`;
  }
  return `${formattedNum} ${canonical}`;
}

export function scaleIngredientAmount(
  amount: number | null,
  baseServings: number,
  targetGuests: number
): number | null {
  if (amount === null) return null;
  const safeBase = baseServings > 0 ? baseServings : 4;
  const safeGuests = Math.max(1, targetGuests);
  return (amount * safeGuests) / safeBase;
}

export function buildShoppingList(
  state: KerstraakState,
  allRecipes: Recipe[],
  options?: { includeExtras?: boolean }
): AggregatedShoppingItem[] {
  const includeExtras = options?.includeExtras ?? true;
  const recipeMap = new Map<string, Recipe>();
  for (const r of allRecipes) {
    recipeMap.set(r.id, r);
  }
  for (const r of state.customRecipes || []) {
    recipeMap.set(r.id, r);
  }

  const map = new Map<string, AggregatedShoppingItem>();

  for (const meal of state.meals) {
    const guestCount = Math.max(1, meal.guests.length);
    for (const slot of meal.slots) {
      if (!slot.recipeId) continue;
      const recipe = recipeMap.get(slot.recipeId);
      if (!recipe) continue;

      for (const ing of recipe.ingredients) {
        const { canonical, factor } = normalizeUnit(ing.unit);
        const normItem = ing.item.trim().toLowerCase();
        const key = `${ing.category}::${normItem}::${canonical}`;

        const scaledBase = scaleIngredientAmount(
          ing.amount,
          recipe.servings,
          guestCount
        );
        const canonicalAmount =
          scaledBase !== null ? scaledBase * factor : null;

        const existing = map.get(key);
        if (existing) {
          if (canonicalAmount !== null) {
            existing.totalAmount = (existing.totalAmount ?? 0) + canonicalAmount;
          }
          const alreadyListed = existing.usedIn.some(
            (u) => u.mealTitle === meal.title && u.recipeName === recipe.name
          );
          if (!alreadyListed) {
            existing.usedIn.push({
              mealTitle: meal.title,
              recipeName: recipe.name,
              guestCount,
            });
          }
          if (ing.note && !existing.notes.includes(ing.note)) {
            existing.notes.push(ing.note);
          }
        } else {
          map.set(key, {
            key,
            item: ing.item.trim(),
            category: ing.category,
            totalAmount: canonicalAmount,
            unit: canonical,
            displayAmount: "",
            usedIn: [
              {
                mealTitle: meal.title,
                recipeName: recipe.name,
                guestCount,
              },
            ],
            notes: ing.note ? [ing.note] : [],
          });
        }
      }
    }
  }

  const items: AggregatedShoppingItem[] = Array.from(map.values()).map((it) => ({
    ...it,
    displayAmount: formatScaledAmount(it.totalAmount, it.unit),
  }));

  if (includeExtras) {
    for (const extra of state.extraGroceries || []) {
      const key = `extra::${extra.id}`;
      items.push({
        key,
        item: extra.item.trim(),
        category: extra.category,
        totalAmount: null,
        unit: "",
        displayAmount: extra.amount?.trim() || "1×",
        usedIn: [
          {
            mealTitle: "Extra",
            recipeName: extra.note?.trim() || "Losse boodschap",
            guestCount: 0,
          },
        ],
        notes: extra.note?.trim() ? [extra.note.trim()] : [],
        extraId: extra.id,
      });
    }
  }

  items.sort((a, b) => {
    const catDiff =
      STORE_CATEGORY_ORDER.indexOf(a.category) -
      STORE_CATEGORY_ORDER.indexOf(b.category);
    if (catDiff !== 0) return catDiff;
    return a.item.localeCompare(b.item, "nl");
  });

  return items;
}
