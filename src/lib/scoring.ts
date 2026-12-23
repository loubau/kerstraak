import { CourseSlot, KerstraakState, MealPlan, Recipe } from "./types";

export type PrepEase = "make-ahead" | "oven-finish" | "last-minute";
export type WeightLevel = 1 | 2 | 3; // 1 = licht, 2 = medium, 3 = rijk
export type ProteinKind = "vega" | "gevogelte" | "vlees" | "vis";

export interface RecipeCulinaryProfile {
  weight: WeightLevel;
  prepEase: PrepEase;
  protein: ProteinKind;
  wineFamilies: string[];
  heroIngredients: string[];
  overlapIngredients: string[];
}

export interface DishRecommendation {
  recipe: Recipe;
  score: number;
  profile: RecipeCulinaryProfile;
  reasons: { type: "good" | "warn"; text: string }[];
  sharedIngredients: string[];
  sharedWineLabel: string | null;
}

export interface MealFlowSummary {
  flowStatus: "good" | "warn" | "neutral";
  flowText: string;
  prepStatus: "good" | "warn" | "neutral";
  prepText: string;
  synergyText: string;
}

const PANTRY_IGNORE = new Set([
  "zout",
  "peper",
  "zeezout",
  "zeezoutvlokken",
  "zwarte peper",
  "witte peper",
  "olijfolie",
  "milde olijfolie",
  "extra vergine olijfolie",
  "zonnebloemolie",
  "water",
  "kristalsuiker",
  "fijne kristalsuiker",
  "suiker",
  "bloem",
  "patentbloem",
  "tarwebloem",
  "roomboter",
  "ongezouten roomboter",
  "zachte roomboter",
  "koude roomboter",
  "boerenroomboter",
  "boter",
  "eieren",
  "grote eieren",
  "dagverse eieren",
  "eidooier",
  "eidooiers",
  "eiwit",
  "volle melk",
  "melk",
  "slagroom",
]);

function normalizeIngredientTokens(item: string): string[] {
  const lower = item
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-zà-ÿ0-9\s-]/g, " ");

  const canonicalMap: [RegExp, string][] = [
    [/knolselderij|knos/, "knolselderij"],
    [/prei/, "prei"],
    [/spruit/, "spruitjes"],
    [/witlof/, "witlof"],
    [/pastinaak/, "pastinaak"],
    [/pompoen/, "pompoen"],
    [/venkel/, "venkel"],
    [/biet/, "bieten"],
    [/cavolo|palmkool/, "cavolo nero"],
    [/savooie/, "savooiekool"],
    [/spitskool/, "spitskool"],
    [/aubergine/, "aubergine"],
    [/shiitake/, "shiitake"],
    [/paddenstoel|champignon|oesterzwam|cantharel|portobello/, "paddenstoelen"],
    [/sjalot/, "sjalotten"],
    [/bosui|lente-ui/, "bosui"],
    [/gember/, "gember"],
    [/knoflook/, "knoflook"],
    [/miso/, "witte/donkere miso"],
    [/shaoxing/, "Shaoxing wijn"],
    [/mirin/, "mirin"],
    [/sojasaus|soja/, "sojasaus"],
    [/sesam/, "sesam"],
    [/steranijs/, "steranijs"],
    [/vijfkruiden|five-spice/, "vijfkruidenpoeder"],
    [/yuzu/, "yuzu"],
    [/bloedsinaasappel|sinaasappel/, "sinaasappel"],
    [/grapefruit|pomelo/, "grapefruit/pomelo"],
    [/limoen/, "limoen"],
    [/citroengras/, "citroengras"],
    [/citroen/, "citroen"],
    [/peer|peren/, "peren"],
    [/kweepeer/, "kweepeer"],
    [/pruim/, "pruimen"],
    [/appel(?!stroop|cider)/, "appels"],
    [/cider/, "appelcider"],
    [/calvados/, "Calvados"],
    [/port/, "rode port"],
    [/kastanje/, "kastanjes"],
    [/walnoot|walnoten/, "walnoten"],
    [/amandel/, "amandelen"],
    [/geitenkaas/, "geitenkaas"],
    [/comt[eé]|gruy[eè]re/, "Comté/Gruyère"],
    [/parmezaan/, "Parmezaan"],
    [/cheddar/, "cheddar"],
    [/cr[eè]me fra[iî]che/, "crème fraîche"],
    [/eend/, "eend"],
    [/kip/, "kip"],
    [/konijn/, "konijn"],
    [/bladerdeeg/, "bladerdeeg"],
    [/brioche/, "brioche"],
    [/zuurdesem/, "zuurdesem"],
    [/bieslook/, "bieslook"],
    [/salie/, "salie"],
    [/rozemarijn/, "rozemarijn"],
    [/tijm/, "tijm"],
    [/dragon/, "dragon"],
    [/koriander/, "koriander"],
    [/peterselie/, "peterselie"],
    [/chocola|cacao/, "chocolade"],
  ];

  const found: string[] = [];
  for (const [rx, label] of canonicalMap) {
    if (rx.test(lower)) found.push(label);
  }
  if (found.length > 0) return Array.from(new Set(found));

  const trimmed = lower.trim();
  if (!trimmed || PANTRY_IGNORE.has(trimmed)) return [];
  return [];
}

function extractWineFamilies(recipe: Recipe): { id: string; label: string; isWhiteOrBubble: boolean }[] {
  const txt = `${recipe.winePairing.primary} ${recipe.winePairing.alternatives.join(" ")}`.toLowerCase();
  const fams: { id: string; label: string; isWhiteOrBubble: boolean }[] = [];
  const add = (id: string, label: string, isWhiteOrBubble: boolean) => {
    if (!fams.some((f) => f.id === id)) fams.push({ id, label, isWhiteOrBubble });
  };

  if (/champagne|cr[eé]mant|prosecco|cava|franciacorta|bubbel/.test(txt)) {
    add("bubbel", "Crémant / Champagne", true);
  }
  if (/riesling/.test(txt)) {
    add("riesling", "Droge Riesling", true);
  }
  if (/chablis|bourgogne blanc|chardonnay|meursault|saint-v[eé]ran|pouilly-fuiss[eé]|m[aâ]con|jura/.test(txt)) {
    add("bourgogne-wit", "Witte Bourgogne / Chardonnay", true);
  }
  if (/sauvignon|sancerre|pouilly-fum[eé]|chenin|vouvray|gr[uü]ner|vermentino|soave|gavi|verd[ic]+hio|pinot blanc|pinot bianco|pinot grigio|edelzwicker|rueda|bordeaux/.test(txt)) {
    add("fris-wit", "Fris wit (Chenin / Sauvignon / Pinot Blanc)", true);
  }
  if (/pinot gris|viognier|gew[uü]rztraminer|rh[oô]ne.*wit|wit.*rh[oô]ne/.test(txt)) {
    add("aromatisch-wit", "Aromatisch wit (Pinot Gris / Viognier)", true);
  }
  if (/ros[eé]|tavel|bandol/.test(txt)) {
    add("rose", "Droge Rosé", true);
  }
  if (/pinot noir|bourgogne rouge|sp[aä]tburgunder|gevrey|chambolle/.test(txt)) {
    add("pinot-noir", "Pinot Noir / Bourgogne Rouge", false);
  }
  if (/beaujolais|gamay|morgon|fleurie|lambrusco|dolcetto|barbera|valpolicella/.test(txt)) {
    add("licht-rood", "Sappig licht rood (Beaujolais)", false);
  }
  if (/rh[oô]ne|ch[aâ]teauneuf|syrah|shiraz|malbec|merlot|carmen[eè]re|chianti|saint-[eé]milion/.test(txt)) {
    add("krachtig-rood", "Voller rood (Rhône / Merlot)", false);
  }
  if (/cider/.test(txt)) {
    add("cider", "Droge Cider", true);
  }
  if (/moscato|sauternes|coteaux du layon|auslese|passito|muscat|vin santo/.test(txt)) {
    add("dessert-wit", "Witte dessertwijn (Moscato / Sauternes)", true);
  }
  if (/banyuls|maury|port|brachetto|pedro xim[eé]nez/.test(txt)) {
    add("dessert-rood", "Rode dessertwijn / Port", false);
  }
  if (/bier|ale|dubbel/.test(txt)) {
    add("bier", "Speciaalbier", false);
  }
  return fams;
}

export function getRecipeProfile(recipe: Recipe): RecipeCulinaryProfile {
  const text = `${recipe.name} ${recipe.chefTip} ${recipe.prepAhead || ""} ${recipe.steps.join(" ")} ${recipe.styleTags.join(" ")}`.toLowerCase();

  // 1. Prep Ease
  let prepEase: PrepEase = "oven-finish";
  if (
    /dag(en)? (ervoor|vooraf|van tevoren|eerder)|een nacht|invriezen|opstijven|koud|kamertemperatuur|slowcooker|crockpot|stoof|stoven|bouillon|soep|terrine|parfait|posset|charlotte|semifreddo|gepocheerde peren|ijstrio|bûche|meringuetaart|knospuree/.test(
      text
    ) &&
    !/vlak voor serveren.*bakken|frituur.*direct|pocheer de eieren|roerbak|op hoog vuur.*bak/.test(
      text
    )
  ) {
    prepEase = "make-ahead";
  } else if (
    /souffl[eé]|direct serveren|frituur|roerbak|flinterdun.*hoog vuur|eendenborst|konijnspies|bulgogi|zwaardvis|pocheer de eieren|steak tartare|guotie|nems/.test(
      text
    )
  ) {
    prepEase = "last-minute";
  } else if (/oven|rooster|gril|gratineer|braad|bladerdeeg|tarte tatin/.test(text)) {
    prepEase = "oven-finish";
  }

  // Override specific known recipes for accuracy
  if (
    [
      "ies-knospuree",
      "2026-paddenstoelen-misobouillon",
      "2026-pastinaaksoep-citroengras",
      "2026-hong-shao-rou-buikspek",
      "2026-paddenstoelen-bourguignon-miso",
      "2026-gepocheerde-peren-kardemom-earl-grey",
      "2026-yuzu-posset-zwarte-sesam",
      "arch-paddenstoelen-parfait",
      "arch-varkenswangen-sauce-robert",
      "arch-crockpot-shortribs",
      "arch-vlaams-konijn",
      "arch-buche-mary-berry",
      "arch-perencharlotte",
      "arch-semifreddo-pinoli",
      "arch-kalfsschenkel-cider",
      "arch-prei-miso-salsa",
      "fiona-jiaozi-lam-selderij-wortel",
      "cn-zui-ji-dronken-kip",
      "cn-huaiyang-shizitou",
      "cn-wensi-tofu-consomme",
      "cn-donggu-ba-caidan",
      "cn-lizi-menji-kip-kastanje",
      "cn-dongpo-rou-hangzhou",
      "cn-bing-tang-winterpeer",
      "kerst-restjes-hergebruik",
    ].includes(recipe.id)
  ) {
    prepEase = "make-ahead";
  } else if (
    [
      "2026-sichuan-comte-gougeres",
      "cn-siu-yuk-krokant-buikspek",
      "cn-zhangcha-ya-thee-eend",
      "2026-miso-boter-kip-prei-shaoxing",
      "2026-pompoen-gembertomaten-yoghurt",
      "2026-spruitjes-steranijs-grapefruit",
      "2026-witlof-honing-mosterd-miso",
      "arch-confit-de-canard",
      "arch-melanzane",
      "arch-ottolenghi-aligot",
      "arch-ballontine-spitskool-cantharel",
      "arch-biet-wellington",
      "arch-ree-wellington",
      "2026-gordon-ramsay-beef-wellington",
    ].includes(recipe.id)
  ) {
    prepEase = "oven-finish";
  }

  // 2. Weight / Richness (1 = licht, 2 = medium, 3 = rijk)
  let weight: WeightLevel = 2;
  if (
    /licht|fris|salade|carpaccio|bouillon|soep|courgette|tomaat|yuzu|gepocheerde peren|zomerfruit|spoom|witlof|spruitjes|prei|zwaardvis/.test(
      text
    ) &&
    !/velout[eé]|shortribs|buikspek|wellington|aligot|confit|bûche|ganache|nemesis|cheeseburger/.test(
      text
    )
  ) {
    weight = 1;
  } else if (
    /wellington|shortribs|buikspek|confit|aligot|robuchon|bûche|ganache|cheeseburger|welsh rarebit|kalfsschenkel|varkenswangen|zwezerik|melanzane|parfait|tarte tatin|casserole/.test(
      text
    )
  ) {
    weight = 3;
  }

  // 3. Protein kind
  let protein: ProteinKind = "vega";
  if (recipe.containsFishSeafood) {
    protein = "vis";
  } else if (!recipe.isVegetarian) {
    if (/kip|eend|konijn|gevogelte|poussin/.test(text)) {
      protein = "gevogelte";
    } else {
      protein = "vlees";
    }
  }

  // 4. Ingredients
  const tokens = new Set<string>();
  for (const ing of recipe.ingredients) {
    for (const t of normalizeIngredientTokens(ing.item)) {
      tokens.add(t);
    }
  }
  const overlapIngredients = Array.from(tokens);

  // Hero ingredient(s) to avoid repeating literally on the same evening (e.g. knos soup + knos puree)
  const heroIngredients: string[] = [];
  if (/knolselderij|knos/.test(recipe.name.toLowerCase())) heroIngredients.push("knolselderij");
  if (/paddenstoel|oesterzwam|shiitake/.test(recipe.name.toLowerCase())) heroIngredients.push("paddenstoelen");
  if (/prei/.test(recipe.name.toLowerCase())) heroIngredients.push("prei");
  if (/witlof/.test(recipe.name.toLowerCase())) heroIngredients.push("witlof");
  if (/spruit/.test(recipe.name.toLowerCase())) heroIngredients.push("spruitjes");
  if (/eend|canard/.test(recipe.name.toLowerCase())) heroIngredients.push("eend");
  if (/venkel/.test(recipe.name.toLowerCase())) heroIngredients.push("venkel");
  if (/peer|peren/.test(recipe.name.toLowerCase())) heroIngredients.push("peren");

  const wineFams = extractWineFamilies(recipe).map((f) => f.id);

  return {
    weight,
    prepEase,
    protein,
    wineFamilies: wineFams,
    heroIngredients,
    overlapIngredients,
  };
}

export function rankRecipesForSlot(
  state: KerstraakState,
  meal: MealPlan,
  slot: CourseSlot,
  allRecipes: Recipe[]
): DishRecommendation[] {
  const recipeMap = new Map(allRecipes.map((r) => [r.id, r]));

  // Gather other chosen dishes in the SAME meal
  const otherSlotsInMeal = meal.slots
    .map((s, index) => ({ slot: s, index, recipe: s.recipeId ? recipeMap.get(s.recipeId) || null : null }))
    .filter((x) => x.slot.id !== slot.id && x.recipe !== null);

  const currentSlotIndex = meal.slots.findIndex((s) => s.id === slot.id);

  const sameMealIngredients = new Set<string>();
  const sameMealHeroes = new Set<string>();
  const sameMealWhiteWines = new Map<string, string>(); // famId -> label
  const sameMealAllWines = new Map<string, string>();
  let sameMealMeatCount = 0;
  let sameMealLastMinuteCount = 0;

  for (const { recipe } of otherSlotsInMeal) {
    if (!recipe) continue;
    const p = getRecipeProfile(recipe);
    p.overlapIngredients.forEach((t) => sameMealIngredients.add(t));
    p.heroIngredients.forEach((h) => sameMealHeroes.add(h));
    if (p.protein === "vlees" || p.protein === "gevogelte") sameMealMeatCount++;
    if (p.prepEase === "last-minute") sameMealLastMinuteCount++;

    for (const wf of extractWineFamilies(recipe)) {
      sameMealAllWines.set(wf.id, wf.label);
      if (wf.isWhiteOrBubble) sameMealWhiteWines.set(wf.id, wf.label);
    }
  }

  // Gather ingredients across OTHER meals of the Christmas weekend (for shopping efficiency)
  const weekendIngredients = new Set<string>();
  let weekendLeonieCount = 0;
  for (const m of state.meals) {
    const leonieHere = m.guests.some((g) => g.toLowerCase() === "leonie");
    for (const s of m.slots) {
      if (m.id === meal.id && s.id === slot.id) continue;
      if (!s.recipeId) continue;
      const r = recipeMap.get(s.recipeId);
      if (!r) continue;
      if (leonieHere && (r.containsFishSeafood || r.containsOrganMeat)) {
        weekendLeonieCount++;
      }
      if (m.id !== meal.id) {
        getRecipeProfile(r).overlapIngredients.forEach((t) => weekendIngredients.add(t));
      }
    }
  }

  // Previous and next chosen dishes in this meal (for flow progression)
  const prevChosen = [...otherSlotsInMeal]
    .filter((x) => x.index < currentSlotIndex)
    .sort((a, b) => b.index - a.index)[0]?.recipe;
  const nextChosen = [...otherSlotsInMeal]
    .filter((x) => x.index > currentSlotIndex)
    .sort((a, b) => a.index - b.index)[0]?.recipe;

  const leonieHere = meal.guests.some((g) => g.toLowerCase() === "leonie");

  // Compatible candidates
  const compatible = allRecipes.filter((r) =>
    r.courses.some((c) => slot.allowedCourses.includes(c))
  );

  const scored: DishRecommendation[] = compatible.map((recipe) => {
    const profile = getRecipeProfile(recipe);
    let score = 50;
    const reasons: { type: "good" | "warn"; text: string }[] = [];

    // 1. Prep practicality
    if (profile.prepEase === "make-ahead") {
      score += 18;
      reasons.push({ type: "good", text: "Vooruit te maken" });
    } else if (profile.prepEase === "oven-finish") {
      score += 10;
      reasons.push({ type: "good", text: "Alleen oven-finish" });
    } else {
      if (sameMealLastMinuteCount >= 1) {
        score -= 16;
        reasons.push({ type: "warn", text: "Live bakwerk (al druk)" });
      } else {
        score -= 3;
      }
    }

    // 2. Wine synergy (especially same-evening white / sparkling!)
    const candidateWines = extractWineFamilies(recipe);
    let sharedWineLabel: string | null = null;
    for (const wf of candidateWines) {
      if (wf.isWhiteOrBubble && sameMealWhiteWines.has(wf.id)) {
        score += 22;
        sharedWineLabel = sameMealWhiteWines.get(wf.id)!;
        reasons.push({ type: "good", text: `Zelfde wijn: ${sharedWineLabel}` });
        break;
      } else if (sameMealAllWines.has(wf.id)) {
        score += 12;
        sharedWineLabel = sameMealAllWines.get(wf.id)!;
        reasons.push({ type: "good", text: `Wijnmatch: ${sharedWineLabel}` });
        break;
      }
    }

    // 3. Ingredient overlap (same meal + across weekend)
    const overlapSame = profile.overlapIngredients.filter((t) =>
      sameMealIngredients.has(t)
    );
    const overlapOther = profile.overlapIngredients.filter(
      (t) => !sameMealIngredients.has(t) && weekendIngredients.has(t)
    );
    const sharedIngredients = [...overlapSame, ...overlapOther];

    if (sharedIngredients.length > 0) {
      const overlapPoints = Math.min(20, overlapSame.length * 6 + overlapOther.length * 4);
      score += overlapPoints;
      reasons.push({
        type: "good",
        text: `Overlap: ${sharedIngredients.slice(0, 3).join(", ")}`,
      });
    }

    // Avoid repeating exact hero ingredient on the same evening (e.g. knos soup + knos puree)
    const duplicateHero = profile.heroIngredients.find((h) => sameMealHeroes.has(h));
    if (duplicateHero) {
      score -= 22;
      reasons.push({
        type: "warn",
        text: `Al ${duplicateHero} op deze avond`,
      });
    }

    // 4. Flow & Balance (weight progression + protein variety)
    if (!meal.isBuffet) {
      if (prevChosen) {
        const prevP = getRecipeProfile(prevChosen);
        // Heavy course before lighter main/course
        if (prevP.weight === 3 && profile.weight === 1 && !slot.allowedCourses.includes("na") && !slot.allowedCourses.includes("spoom")) {
          score -= 14;
          reasons.push({ type: "warn", text: "Lichter dan vorige gang" });
        } else if (prevP.weight <= profile.weight && slot.allowedCourses.includes("hoofd")) {
          score += 6;
        }
      }
      if (nextChosen) {
        const nextP = getRecipeProfile(nextChosen);
        if (profile.weight === 3 && nextP.weight === 1 && !slot.allowedCourses.includes("na")) {
          score -= 14;
          reasons.push({ type: "warn", text: "Zwaarder dan volgende gang" });
        }
      }

      // Protein balance: avoid all-meat dinners
      if (sameMealMeatCount >= 2 && (profile.protein === "vlees" || profile.protein === "gevogelte")) {
        score -= 16;
        reasons.push({ type: "warn", text: "Al veel vlees op deze avond" });
      } else if (sameMealMeatCount >= 1 && profile.protein === "vega" && !slot.allowedCourses.includes("na")) {
        score += 10;
        reasons.push({ type: "good", text: "Mooie vega-afwisseling" });
      }
    } else {
      // Buffet bonuses: prefer buffet-friendly & make-ahead
      if (recipe.styleTags.some((t) => t.toLowerCase().includes("buffet"))) {
        score += 14;
        reasons.push({ type: "good", text: "Buffet-vriendelijk" });
      }
    }

    // 5. 2026 Guidelines fit & family votes
    if (recipe.isNew2026) {
      score += 6;
    }
    if (recipe.isSignatureAnchor || (state.fixedRecipeIds || []).includes(recipe.id)) {
      score += 14;
      reasons.unshift({ type: "good", text: "Vastgezet" });
    }
    const recipeVotes = state.votes?.[recipe.id] || {};
    const ups = Object.values(recipeVotes).filter((v) => v === 1).length;
    const downs = Object.values(recipeVotes).filter((v) => v === -1).length;
    const netVotes = ups - downs;
    if (netVotes > 0) {
      score += Math.min(24, netVotes * 8);
      reasons.unshift({ type: "good", text: `👍 ${ups} stem${ups === 1 ? "" : "men"}` });
    } else if (netVotes < 0) {
      score += Math.max(-24, netVotes * 10);
      reasons.push({ type: "warn", text: `👎 ${downs} tegen` });
    }
    if (
      leonieHere &&
      (recipe.containsFishSeafood || recipe.containsOrganMeat) &&
      weekendLeonieCount >= 2
    ) {
      score -= 18;
      reasons.push({ type: "warn", text: "Leonie-max (2×) al bereikt" });
    }

    // Prevent picking exact same recipe twice in same meal
    if (otherSlotsInMeal.some((x) => x.recipe?.id === recipe.id)) {
      score -= 60;
    }

    return {
      recipe,
      score,
      profile,
      reasons: reasons.slice(0, 3),
      sharedIngredients,
      sharedWineLabel,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored;
}

export function analyzeMealFlow(
  meal: MealPlan,
  allRecipes: Recipe[]
): MealFlowSummary {
  const recipeMap = new Map(allRecipes.map((r) => [r.id, r]));
  const chosen = meal.slots
    .map((s) => ({ slot: s, recipe: s.recipeId ? recipeMap.get(s.recipeId) || null : null }))
    .filter((x): x is { slot: CourseSlot; recipe: Recipe } => x.recipe !== null);

  if (chosen.length === 0) {
    return {
      flowStatus: "neutral",
      flowText: "Kies je eerste gerecht — de picker sorteert daarna automatisch op wijn, overlap en opbouw.",
      prepStatus: "neutral",
      prepText: "Nog geen gangen gekozen.",
      synergyText: "Wijn- & ingrediënt-overlap verschijnt zodra je 2+ gangen kiest.",
    };
  }

  const profiles = chosen.map((c) => ({ ...c, p: getRecipeProfile(c.recipe) }));

  // Check prep practicality
  const lastMin = profiles.filter((x) => x.p.prepEase === "last-minute");
  const makeAheadOrOven = profiles.filter((x) => x.p.prepEase !== "last-minute");

  const prepStatus: "good" | "warn" | "neutral" =
    lastMin.length <= 1 ? "good" : "warn";
  const prepText =
    lastMin.length <= 1
      ? `Praktisch: ${makeAheadOrOven.length}/${chosen.length} vooruit/oven${
          lastMin.length === 1 ? ` · 1 live moment (${lastMin[0].slot.label})` : ""
        }`
      : `Druk in de keuken: ${lastMin.length} gangen vragen last-minute werk (${lastMin
          .map((x) => x.slot.label)
          .join(", ")})`;

  // Check flow (meat count & heavy-before-light)
  const savory = profiles.filter(
    (x) => !x.slot.allowedCourses.includes("na") && !x.slot.allowedCourses.includes("spoom")
  );
  const meatCount = savory.filter(
    (x) => x.p.protein === "vlees" || x.p.protein === "gevogelte"
  ).length;
  const vegaCount = savory.filter((x) => x.p.protein === "vega").length;

  let heavyBeforeLight = false;
  for (let i = 0; i < savory.length - 1; i++) {
    const cur = savory[i];
    const nxt = savory[i + 1];
    if (
      !cur.slot.allowedCourses.includes("bij") &&
      !nxt.slot.allowedCourses.includes("bij") &&
      cur.p.weight === 3 &&
      nxt.p.weight === 1
    ) {
      heavyBeforeLight = true;
    }
  }

  let flowStatus: "good" | "warn" | "neutral" = "good";
  let flowText = `Mooie balans (${vegaCount} vega · ${meatCount} vlees/gevogelte)`;
  if (heavyBeforeLight) {
    flowStatus = "warn";
    flowText = "Opbouw-tip: er zit een zwaardere gang vóór een lichtere gang.";
  } else if (!meal.isBuffet && meatCount >= 3 && vegaCount === 0) {
    flowStatus = "warn";
    flowText = `Veel vlees (${meatCount}×) — een vegetarische tussen- of voorgang maakt het lichter.`;
  }

  // Synergy: count shared ingredients & shared wines within this meal
  const ingCounts = new Map<string, number>();
  const wineCounts = new Map<string, { label: string; count: number }>();
  for (const { recipe, p } of profiles) {
    for (const ing of p.overlapIngredients) {
      ingCounts.set(ing, (ingCounts.get(ing) || 0) + 1);
    }
    for (const wf of extractWineFamilies(recipe)) {
      const prev = wineCounts.get(wf.id);
      wineCounts.set(wf.id, { label: wf.label, count: (prev?.count || 0) + 1 });
    }
  }
  const sharedIngs = Array.from(ingCounts.entries())
    .filter(([, c]) => c >= 2)
    .map(([k]) => k);
  const sharedWines = Array.from(wineCounts.values()).filter((v) => v.count >= 2);

  const synergyParts: string[] = [];
  if (sharedWines.length > 0) {
    synergyParts.push(
      `Gedeelde wijn: ${sharedWines.map((w) => `${w.label} (${w.count}×)`).join(", ")}`
    );
  }
  if (sharedIngs.length > 0) {
    synergyParts.push(
      `Ingrediënt-overlap: ${sharedIngs.slice(0, 4).join(", ")}${
        sharedIngs.length > 4 ? ` +${sharedIngs.length - 4}` : ""
      }`
    );
  }
  const synergyText =
    synergyParts.length > 0
      ? synergyParts.join(" · ")
      : "Kies nog een gang om wijn- en ingrediënt-overlap te zien.";

  return { flowStatus, flowText, prepStatus, prepText, synergyText };
}

export interface CourseCoverageBucket {
  id: string;
  label: string;
  courses: string[];
  neededSlots: number;
  coveredCount: number;
  status: "under" | "ok" | "over";
}

export interface VotingPoolItem {
  recipe: Recipe;
  score: number;
  isFixed: boolean;
  upvoters: string[];
  downvoters: string[];
  netVotes: number;
  sharedIngredients: string[];
  sharedWineLabel: string | null;
  fillsNeededCourse: string | null;
  prepEase: PrepEase;
}

const COVERAGE_BUCKETS: { id: string; label: string; courses: string[] }[] = [
  { id: "amuse", label: "Amuse / Hapje", courses: ["amuse", "hapje"] },
  { id: "voor", label: "Voor / Soep", courses: ["voor", "soep"] },
  { id: "tussen", label: "Tussen", courses: ["tussen", "spoom"] },
  { id: "hoofd", label: "Hoofd", courses: ["hoofd"] },
  { id: "bij", label: "Bijgerecht", courses: ["bij"] },
  { id: "ontbijt", label: "Ontbijt / Brunch", courses: ["ontbijt"] },
  { id: "na", label: "Dessert", courses: ["na"] },
];

export function getCourseCoverage(
  state: KerstraakState,
  allRecipes: Recipe[]
): CourseCoverageBucket[] {
  const fixedSet = new Set(state.fixedRecipeIds || []);
  const votes = state.votes || {};

  // Active pool = fixed recipes OR recipes with netVotes > 0 OR already placed in a meal
  const placedIds = new Set<string>();
  for (const m of state.meals) {
    for (const s of m.slots) {
      if (s.recipeId) placedIds.add(s.recipeId);
    }
  }

  const activePool = allRecipes.filter((r) => {
    if (r.id === "kerst-restjes-hergebruik") return false;
    const rv = votes[r.id] || {};
    const net = Object.values(rv).reduce<number>((acc, v) => acc + v, 0);
    return fixedSet.has(r.id) || net > 0 || placedIds.has(r.id);
  });

  // Assign each active dish to AT MOST ONE bucket (its primary course, or the most needed compatible bucket)
  // so multi-course dishes are never double-counted across Voor + Tussen!
  const bucketDefs = COVERAGE_BUCKETS.map((b) => {
    let neededSlots = 0;
    for (const m of state.meals) {
      for (const s of m.slots) {
        if (b.courses.includes(s.allowedCourses[0])) {
          neededSlots++;
        }
      }
    }
    return { ...b, neededSlots, coveredCount: 0 };
  });

  for (const r of activePool) {
    const matchingBuckets = bucketDefs.filter((b) =>
      r.courses.some((c) => b.courses.includes(c))
    );
    if (matchingBuckets.length === 0) continue;
    // Prefer the bucket that matches r.courses[0] unless another matching bucket is still underoccupied
    const primaryBucket =
      matchingBuckets.find((b) => b.courses.includes(r.courses[0])) ||
      matchingBuckets[0];
    const underMatch = matchingBuckets.find(
      (b) => b.coveredCount < b.neededSlots
    );
    const chosen =
      primaryBucket.coveredCount < primaryBucket.neededSlots
        ? primaryBucket
        : underMatch || primaryBucket;
    chosen.coveredCount += 1;
  }

  return bucketDefs.map((b) => {
    const status: "under" | "ok" | "over" =
      b.coveredCount < b.neededSlots
        ? "under"
        : b.coveredCount > b.neededSlots + 2
        ? "over"
        : "ok";
    return { ...b, status };
  });
}

export function rankRecipesForVotingPool(
  state: KerstraakState,
  allRecipes: Recipe[]
): VotingPoolItem[] {
  const fixedSet = new Set(state.fixedRecipeIds || []);
  const votes = state.votes || {};
  const coverage = getCourseCoverage(state, allRecipes);
  const underBuckets = coverage.filter((c) => c.status === "under");

  // Build ingredient & wine pool from fixed + net-upvoted + placed dishes
  const poolIngredients = new Set<string>();
  const poolWines = new Map<string, string>();
  const placedIds = new Set<string>();
  for (const m of state.meals) {
    for (const s of m.slots) {
      if (s.recipeId) placedIds.add(s.recipeId);
    }
  }

  for (const r of allRecipes) {
    const rv = votes[r.id] || {};
    const net = Object.values(rv).reduce<number>((acc, v) => acc + v, 0);
    if (fixedSet.has(r.id) || net > 0 || placedIds.has(r.id)) {
      const p = getRecipeProfile(r);
      p.overlapIngredients.forEach((t) => poolIngredients.add(t));
      for (const wf of extractWineFamilies(r)) {
        poolWines.set(wf.id, wf.label);
      }
    }
  }

  const items: VotingPoolItem[] = allRecipes
    .filter((r) => r.id !== "kerst-restjes-hergebruik")
    .map((recipe) => {
      const rv = votes[recipe.id] || {};
      const upvoters = Object.entries(rv)
        .filter(([, v]) => v === 1)
        .map(([name]) => name);
      const downvoters = Object.entries(rv)
        .filter(([, v]) => v === -1)
        .map(([name]) => name);
      const netVotes = upvoters.length - downvoters.length;
      const isFixed = fixedSet.has(recipe.id);
      const profile = getRecipeProfile(recipe);

      let score = 40;
      if (isFixed) score += 45;
      score += netVotes * 16;
      if (recipe.isUserSuggestion) score += 12;
      if (recipe.isNew2026) score += 6;
      if (profile.prepEase === "make-ahead") score += 8;
      else if (profile.prepEase === "oven-finish") score += 4;

      // Ingredient overlap with pool
      const sharedIngredients = profile.overlapIngredients.filter((t) =>
        poolIngredients.has(t)
      );
      score += Math.min(18, sharedIngredients.length * 4);

      // Wine overlap with pool
      let sharedWineLabel: string | null = null;
      for (const wf of extractWineFamilies(recipe)) {
        if (poolWines.has(wf.id)) {
          sharedWineLabel = poolWines.get(wf.id)!;
          score += 10;
          break;
        }
      }

      // Boost if it fills an underoccupied course slot
      let fillsNeededCourse: string | null = null;
      for (const ub of underBuckets) {
        if (recipe.courses.some((c) => ub.courses.includes(c))) {
          fillsNeededCourse = ub.label;
          score += 14;
          break;
        }
      }

      return {
        recipe,
        score,
        isFixed,
        upvoters,
        downvoters,
        netVotes,
        sharedIngredients: sharedIngredients.slice(0, 4),
        sharedWineLabel,
        fillsNeededCourse,
        prepEase: profile.prepEase,
      };
    });

  items.sort((a, b) => b.score - a.score);
  return items;
}
