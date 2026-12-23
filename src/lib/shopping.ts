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
  if (u === "stengel" || u === "stengels")
    return { canonical: "stengels", factor: 1 };
  if (u === "teen" || u === "tenen")
    return { canonical: "tenen", factor: 1 };
  if (u === "takje" || u === "takjes")
    return { canonical: "takjes", factor: 1 };
  if (u === "bosje" || u === "bosjes")
    return { canonical: "bosje", factor: 1 };
  return { canonical: u, factor: 1 };
}

/**
 * Strip parenthetical prep notes like "(gepeld, gehalveerd)" or "(fijne brunoise)"
 * and merge common Dutch ingredient synonyms so the shopping list doesn't split
 * e.g. shallots, butter, eggs, or garlic into 4 separate rows.
 */
function canonicalizeIngredientName(raw: string): { keyName: string; displayName: string } {
  const withoutParens = raw.replace(/\s*\([^)]*\)/g, "").trim();
  const base = withoutParens || raw.trim();
  const low = base.toLowerCase();

  // Merge common variants even when recipes include minor seasoning/garnish suffixes
  if (/sesamzaad/.test(low) && !/sojasaus/.test(low)) {
    return { keyName: "geroosterd sesamzaad", displayName: "Geroosterd sesamzaad (wit & zwart)" };
  }
  if (/^citroen(sap|en)?(\s*(&|of)\s*(yuzusap|zwarte peper|snufje fijn zout))?$/.test(low) || /^biologische\s+citroen(en)?$/.test(low)) {
    return { keyName: "citroenen", displayName: "Citroenen / citroensap" };
  }
  if (/^maldon\s+zeezoutvlokken/.test(low)) {
    return { keyName: "maldon zeezout & peper", displayName: "Maldon zeezoutvlokken & peper" };
  }
  if (/^cr[eè]me\s+fra[iî]che/.test(low)) {
    return { keyName: "creme fraiche", displayName: "Crème fraîche" };
  }

  // Only map single-ingredient items (don't collapse compound items with "&")
  if (!low.includes("&") && !low.includes(" en ")) {
    if (/^(banaan-?\s*of\s*gewone\s*)?sjalot(ten)?$|^banaansjalot(ten)?$/.test(low)) {
      return { keyName: "sjalotten", displayName: "Sjalotten" };
    }
    if (/^(ijskoude\s+|ongezouten\s+|boeren)?(room)?boter$/.test(low) || low === "ongezouten boerenroomboter" || low === "ijskoude ongezouten roomboter") {
      return { keyName: "ongezouten roomboter", displayName: "Ongezouten roomboter" };
    }
    if (/^(zeer\s+verse\s+|grote\s+|dagverse\s+)?(vrije-uitloop|boerderij)?eieren$/.test(low)) {
      return { keyName: "eieren", displayName: "Vrije-uitloopeieren" };
    }
    if (/^(verse\s+)?knoflook(tenen)?$/.test(low)) {
      return { keyName: "knoflook", displayName: "Knoflook" };
    }
    if (/^(verse\s+)?slagroom$/.test(low)) {
      return { keyName: "slagroom", displayName: "Slagroom (min. 35% vet)" };
    }
    if (/^(ijskoude\s+|verse\s+)?volle melk$/.test(low)) {
      return { keyName: "volle melk", displayName: "Volle melk" };
    }
    if (/^(fijne\s+)?kristalsuiker$/.test(low)) {
      return { keyName: "kristalsuiker", displayName: "Fijne kristalsuiker" };
    }
    if (/^patentbloem$/.test(low)) {
      return { keyName: "patentbloem", displayName: "Patentbloem" };
    }
    if (/^(verse\s+)?cranberries$/.test(low)) {
      return { keyName: "verse cranberries", displayName: "Verse cranberries" };
    }
    if (/^witte\s+(shiro\s+)?miso$|^zoete\s+witte\s+shiro\s+miso$/.test(low)) {
      return { keyName: "witte shiro miso", displayName: "Witte shiro miso" };
    }
    if (/^verse\s+gember$/.test(low)) {
      return { keyName: "verse gember", displayName: "Verse gember" };
    }
    if (/^bosui(en)?$/.test(low)) {
      return { keyName: "bosui", displayName: "Bosui" };
    }
    if (/^eidooier(s)?$/.test(low)) {
      return { keyName: "eidooiers", displayName: "Eidooiers (eieren)" };
    }
    if (/^shaoxing\s+rijstwijn$/.test(low)) {
      return { keyName: "shaoxing rijstwijn", displayName: "Shaoxing rijstwijn" };
    }
    if (/^lichte\s+sojasaus$/.test(low)) {
      return { keyName: "lichte sojasaus", displayName: "Lichte sojasaus" };
    }
    if (/^geroosterde\s+sesamolie$/.test(low)) {
      return { keyName: "geroosterde sesamolie", displayName: "Geroosterde sesamolie" };
    }
    if (/^hele\s+steranijs$|^steranijs$/.test(low)) {
      return { keyName: "steranijs", displayName: "Hele steranijs" };
    }
    if (/^(granny\s+smith\s+)?appels?$/.test(low)) {
      return { keyName: "appels", displayName: "Appels (Granny Smith / Braeburn)" };
    }
    if (/^(geroosterde\s+)?walnoten$/.test(low)) {
      return { keyName: "walnoten", displayName: "Walnoten" };
    }
    if (/^(ambachtelijk\s+|boeren)?(zuur)?desembrood$/.test(low)) {
      return { keyName: "zuurdesembrood", displayName: "Zuurdesembrood" };
    }
    if (/^(stevige\s+gelijke\s+)?prei(en)?$/.test(low)) {
      return { keyName: "prei", displayName: "Prei" };
    }
    if (/^kaneelstokje(s)?$|^ceylon\s+kaneelstokje(s)?$/.test(low)) {
      return { keyName: "kaneelstokjes", displayName: "Ceylon kaneelstokjes" };
    }
    if (/^(verse\s+)?tijm$/.test(low)) {
      return { keyName: "verse tijm", displayName: "Verse tijm" };
    }
    if (/^(verse\s+)?bieslook$/.test(low)) {
      return { keyName: "verse bieslook", displayName: "Verse bieslook" };
    }
    if (/^(verse\s+)?salie$/.test(low)) {
      return { keyName: "verse salie", displayName: "Verse salie" };
    }
    if (/^(extra\s+vierge\s+|neutrale\s+)?olijfolie$/.test(low)) {
      return { keyName: "olijfolie", displayName: "Olijfolie" };
    }
    if (/^(neutrale\s+)?zonnebloemolie$/.test(low)) {
      return { keyName: "zonnebloemolie", displayName: "Zonnebloemolie" };
    }
    if (/^(bloemen)?honing$/.test(low)) {
      return { keyName: "bloemenhoning", displayName: "Bloemenhoning" };
    }
    if (/^ruby\s+port$|^rode\s+port$/.test(low)) {
      return { keyName: "rode port", displayName: "Ruby / rode port" };
    }
    if (/^krachtige\s+rode\s+wijn$|^rode\s+wijn$/.test(low)) {
      return { keyName: "rode wijn", displayName: "Rode wijn" };
    }
    if (/^(lichte\s+)?rijstazijn$/.test(low)) {
      return { keyName: "rijstazijn", displayName: "Lichte rijstazijn" };
    }
    if (/^rode\s?wijnazijn$|^oude\s+rode\s+wijnazijn$|^wijnazijn$/.test(low)) {
      return { keyName: "rode wijnazijn", displayName: "Rode wijnazijn" };
    }
    if (/^(stevige\s+)?witlof(stronken)?$/.test(low)) {
      return { keyName: "witlof", displayName: "Witlof" };
    }
    if (/^(stevige\s+)?winterperen$/.test(low)) {
      return { keyName: "winterperen", displayName: "Winterperen" };
    }
    if (/^(mooie\s+)?spitskool$/.test(low)) {
      return { keyName: "spitskool", displayName: "Spitskool" };
    }
    if (/^(dikke\s+)?koningsoesterzwammen$/.test(low)) {
      return { keyName: "koningsoesterzwammen", displayName: "Koningsoesterzwammen" };
    }
    if (/^(verse\s+vlezige\s+paarse\s+|verse\s+)?vijgen$/.test(low)) {
      return { keyName: "verse vijgen", displayName: "Verse vijgen" };
    }
  }

  return { keyName: low, displayName: base };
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
    return rounded === 1 ? "1 stuk" : `${formattedNum} stuks`;
  }
  if (canonical === "bosje") {
    return rounded === 1 ? "1 bosje" : `${formattedNum} bosjes`;
  }
  if (canonical === "stengels") {
    return rounded === 1 ? "1 stengel" : `${formattedNum} stengels`;
  }
  if (canonical === "tenen") {
    return rounded === 1 ? "1 teen" : `${formattedNum} tenen`;
  }
  if (canonical === "takjes") {
    return rounded === 1 ? "1 takje" : `${formattedNum} takjes`;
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

interface MergedAccumulator {
  key: string;
  item: string;
  category: StoreCategory;
  unitTotals: Map<string, number | null>;
  usedIn: { mealTitle: string; recipeName: string; guestCount: number }[];
  notes: string[];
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
    if (!recipeMap.has(r.id)) {
      recipeMap.set(r.id, r);
    }
  }

  const map = new Map<string, MergedAccumulator>();

  for (const meal of state.meals) {
    const guestCount = Math.max(1, meal.guests.length);
    for (const slot of meal.slots) {
      if (!slot.recipeId) continue;
      const recipe = recipeMap.get(slot.recipeId);
      if (!recipe) continue;

      const portionScale = slot.portionScale ?? 1;
      for (const ing of recipe.ingredients) {
        const { canonical, factor } = normalizeUnit(ing.unit);
        const { keyName, displayName } = canonicalizeIngredientName(ing.item);
        const key = `${ing.category}::${keyName}`;

        const scaledBase = scaleIngredientAmount(
          ing.amount,
          recipe.servings,
          guestCount * portionScale
        );
        const canonicalAmount =
          scaledBase !== null ? scaledBase * factor : null;

        const existing = map.get(key);
        if (existing) {
          const prevAmt = existing.unitTotals.get(canonical);
          if (canonicalAmount !== null) {
            existing.unitTotals.set(
              canonical,
              (prevAmt ?? 0) + canonicalAmount
            );
          } else if (!existing.unitTotals.has(canonical)) {
            existing.unitTotals.set(canonical, null);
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
          const unitTotals = new Map<string, number | null>();
          unitTotals.set(canonical, canonicalAmount);
          map.set(key, {
            key,
            item: displayName,
            category: ing.category,
            unitTotals,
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

  const items: AggregatedShoppingItem[] = Array.from(map.values()).map((acc) => {
    const parts: string[] = [];
    for (const [unit, total] of acc.unitTotals.entries()) {
      if (total === null && acc.unitTotals.size > 1) continue;
      parts.push(formatScaledAmount(total, unit));
    }
    const firstEntry = acc.unitTotals.entries().next().value as
      | [string, number | null]
      | undefined;
    return {
      key: acc.key,
      item: acc.item,
      category: acc.category,
      totalAmount: firstEntry ? firstEntry[1] : null,
      unit: firstEntry ? firstEntry[0] : "",
      displayAmount: parts.join(" + ") || "naar smaak",
      usedIn: acc.usedIn,
      notes: acc.notes,
    };
  });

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
