import { CourseSlot, MealPlan, Recipe } from "./types";

export type TimelineRole = "kitchen" | "host";

export interface TimelineEvent {
  id: string;
  offsetMinutes: number; // Relative to meal start (e.g. -120 = 2h before, +80 = 1h20 after)
  timeLabel: string; // Formatted HH:MM
  role: TimelineRole;
  title: string;
  detail: string;
  ovenTemp?: string;
  ovenConflict?: string;
  chef?: string | null;
  recipeId?: string;
  slotId?: string;
}

export function getDefaultStartTime(mealId: MealPlan["id"]): string {
  switch (mealId) {
    case "kerstavond":
      return "19:00";
    case "kerstdag1_brunch":
      return "11:00";
    case "kerstdag1_diner":
      return "19:00";
    case "kerstdag2_ontbijt":
      return "10:00";
    case "kerstdag2_diner":
      return "18:30";
    default:
      return "19:00";
  }
}

function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number.parseInt(hStr || "19", 10);
  const m = Number.parseInt(mStr || "0", 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return 19 * 60;
  return h * 60 + m;
}

function formatMinutesToHHMM(totalMinutes: number): string {
  const norm = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function detectOvenTemp(recipe: Recipe): string | undefined {
  const fullText = `${recipe.steps.join(" ")} ${recipe.chefTip}`;
  const m = fullText.match(/(\d{3})\s*°C/);
  return m ? `${m[1]} °C` : undefined;
}

function detectBakeMinutes(recipe: Recipe): number {
  const fullText = recipe.steps.join(" ");
  const m = fullText.match(
    /(?:bak|rooster|gaar|braiseer|oven)[^.]{0,45}?(\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?\s*min/i
  );
  if (m) {
    return Number.parseInt(m[2] || m[1], 10);
  }
  return 20;
}

function isRedWine(wine: string): boolean {
  return /pinot noir|bordeaux|saint-[eé]milion|pauillac|barolo|syrah|rh[oô]ne|merlot|carmen[eè]re|beaujolais|morgon|ch[aâ]teauneuf|sp[aä]tburgunder|rood|port/i.test(
    wine
  );
}

function isWhiteOrSparkling(wine: string): boolean {
  return /champagne|cr[eé]mant|prosecco|franciacorta|chablis|chardonnay|riesling|sauvignon|sancerre|pinot blanc|pinot gris|chenin|viognier|sauternes|barsac|muscat|cider|wit|ros[eé]|bubbel|bier|ale|geuze/i.test(
    wine
  );
}

function courseServeOffset(slot: CourseSlot, meal: MealPlan): number {
  if (meal.isBuffet) {
    if (slot.allowedCourses.includes("amuse") || slot.allowedCourses.includes("hapje")) {
      return 0;
    }
    if (slot.allowedCourses.includes("na")) return 105;
    return 25; // Buffet open!
  }
  const c = slot.allowedCourses[0];
  switch (c) {
    case "amuse":
    case "hapje":
      return 0;
    case "voor":
    case "soep":
      return 20;
    case "tussen":
      return 45;
    case "spoom":
      return 65;
    case "hoofd":
    case "bij":
      return 80;
    case "na":
      return 125;
    case "ontbijt":
      return 0;
    default:
      return 30;
  }
}

export function buildMealTimeline(
  meal: MealPlan,
  allRecipes: Recipe[],
  startTimeOverride?: string
): TimelineEvent[] {
  const startStr =
    startTimeOverride || meal.dinnerStartTime || getDefaultStartTime(meal.id);
  const baseMin = parseTimeToMinutes(startStr);
  const recipeMap = new Map(allRecipes.map((r) => [r.id, r]));

  const events: TimelineEvent[] = [];

  const activeSlots = meal.slots
    .map((slot) => ({
      slot,
      recipe: slot.recipeId ? recipeMap.get(slot.recipeId) || null : null,
    }))
    .filter(
      (x): x is { slot: CourseSlot; recipe: Recipe } =>
        Boolean(x.recipe && x.recipe.id !== "kerst-restjes-hergebruik")
    );

  // 1. Collect wines for Host / Sommelier schedule (#3)
  const coldWines: string[] = [];
  const redWines: string[] = [];
  for (const { slot, recipe } of activeSlots) {
    const w = slot.selectedWine?.trim() || recipe.winePairing.primary;
    if (!w || w.startsWith("Volgt het") || w.startsWith("Nog te bepalen")) continue;
    if (isRedWine(w) && !redWines.includes(w)) redWines.push(w);
    if (isWhiteOrSparkling(w) && !coldWines.includes(w)) coldWines.push(w);
  }

  if (coldWines.length > 0) {
    events.push({
      id: `${meal.id}-host-chill`,
      offsetMinutes: -150,
      timeLabel: formatMinutesToHHMM(baseMin - 150),
      role: "host",
      title: "Witte wijn & bubbels koud zetten",
      detail: coldWines.join(" · "),
    });
  }

  if (redWines.length > 0) {
    events.push({
      id: `${meal.id}-host-decant`,
      offsetMinutes: -60,
      timeLabel: formatMinutesToHHMM(baseMin - 60),
      role: "host",
      title: "Rode wijn openen / karafferen",
      detail: `${redWines.join(" · ")} (op keldertemperatuur laten ademen)`,
    });
  }

  // Seating milestone
  events.push({
    id: `${meal.id}-seating`,
    offsetMinutes: 0,
    timeLabel: formatMinutesToHHMM(baseMin),
    role: "host",
    title: meal.isBuffet
      ? `Aanvang ${meal.title} (${meal.guests.length} gasten)`
      : `Aan tafel — ${meal.title} (${meal.guests.length} gasten)`,
    detail: meal.isBuffet
      ? "Aperitief & amuse vooraf; buffet open over ~25 min."
      : "Glazen gevuld, eerste gang start.",
  });

  // Warm plates reminder before main course (for seated dinners)
  const hasMain = activeSlots.some(
    ({ slot }) =>
      slot.allowedCourses.includes("hoofd") &&
      !slot.allowedCourses.includes("amuse")
  );
  if (hasMain && !meal.isBuffet) {
    events.push({
      id: `${meal.id}-host-plates`,
      offsetMinutes: 65,
      timeLabel: formatMinutesToHHMM(baseMin + 65),
      role: "host",
      title: `${meal.guests.length} borden voorverwarmen`,
      detail: "Zet de borden voor het hoofdgerecht warm (60 °C of heet water).",
    });
  }

  // 2. Kitchen & Oven milestones per dish (#1)
  for (const { slot, recipe } of activeSlots) {
    const serveOff = courseServeOffset(slot, meal);
    const ovenTemp = detectOvenTemp(recipe);
    const bakeMin = detectBakeMinutes(recipe);
    const textLower = `${recipe.name} ${recipe.steps.join(" ")}`.toLowerCase();
    const prepLower = (recipe.prepAhead || "").toLowerCase();

    // Cold / make-ahead desserts (like Bûche de Noël) are NOT baked right before serving!
    const isColdMakeAheadDessert =
      slot.allowedCourses.includes("na") &&
      (recipe.id === "arch-buche-mary-berry" ||
        (/1 dag vooraf|dagen vooraf|opstijven|vriezer|koud/.test(prepLower) &&
          !/grill|warm uit de oven|direct uit de oven|heet serveren/.test(
            textLower
          )));

    // Make-ahead stovetop-reheat dishes (like Ies' Knospuree) are reheated au bain-marie, not in the oven!
    const isBainMarieReheat =
      recipe.id === "ies-knospuree" || /au bain-marie op/.test(prepLower);

    // Room-temp lead time for beef/duck/meat mains
    if (
      slot.allowedCourses.includes("hoofd") &&
      /ossenhaas|eendenborst|ribeye|entrecote|reerug|biefstuk/.test(textLower)
    ) {
      events.push({
        id: `${meal.id}-${slot.id}-roomtemp`,
        offsetMinutes: serveOff - 75,
        timeLabel: formatMinutesToHHMM(baseMin + serveOff - 75),
        role: "kitchen",
        title: `Uit koelkast: ${recipe.name}`,
        detail:
          "Op kamertemperatuur laten komen (of Wellington koud klaarzetten voor de oven).",
        chef: slot.assignedChef,
        recipeId: recipe.id,
        slotId: slot.id,
      });
    }

    if (isColdMakeAheadDessert) {
      const pullOff = serveOff - 30;
      events.push({
        id: `${meal.id}-${slot.id}-pull`,
        offsetMinutes: pullOff,
        timeLabel: formatMinutesToHHMM(baseMin + pullOff),
        role: "kitchen",
        title: `Uit koelkast: ${recipe.name}`,
        detail: `${slot.label} · 30 min voor serveren op temperatuur laten komen en garneren.`,
        chef: slot.assignedChef,
        recipeId: recipe.id,
        slotId: slot.id,
      });
    } else if (isBainMarieReheat) {
      const reheatOff = serveOff - 20;
      events.push({
        id: `${meal.id}-${slot.id}-reheat`,
        offsetMinutes: reheatOff,
        timeLabel: formatMinutesToHHMM(baseMin + reheatOff),
        role: "kitchen",
        title: `Opwarmen (fornuis): ${recipe.name}`,
        detail: `${slot.label} · rustig au bain-marie of op laag vuur doorwarmen (geen oven nodig).`,
        chef: slot.assignedChef,
        recipeId: recipe.id,
        slotId: slot.id,
      });
    } else if (ovenTemp) {
      const restMin = /wellington|eendenborst/.test(textLower) ? 12 : 5;
      const startOff = serveOff - bakeMin - restMin;
      events.push({
        id: `${meal.id}-${slot.id}-oven`,
        offsetMinutes: startOff,
        timeLabel: formatMinutesToHHMM(baseMin + startOff),
        role: "kitchen",
        title: `Oven / start: ${recipe.name}`,
        detail: `${slot.label} · ca. ${bakeMin} min op ${ovenTemp}${
          restMin >= 10 ? ` (+ ${restMin} min rusten)` : ""
        }.`,
        ovenTemp,
        chef: slot.assignedChef,
        recipeId: recipe.id,
        slotId: slot.id,
      });
    } else if (
      slot.allowedCourses.includes("hoofd") ||
      slot.allowedCourses.includes("tussen")
    ) {
      const startOff = serveOff - 15;
      events.push({
        id: `${meal.id}-${slot.id}-cook`,
        offsetMinutes: startOff,
        timeLabel: formatMinutesToHHMM(baseMin + startOff),
        role: "kitchen",
        title: `Afmaken / opwarmen: ${recipe.name}`,
        detail: `${slot.label} · laatste 15 min op het fornuis.`,
        chef: slot.assignedChef,
        recipeId: recipe.id,
        slotId: slot.id,
      });
    }

    // Serve + Wine pouring cue
    const wineLabel = slot.selectedWine?.trim() || recipe.winePairing.primary;
    const hasWine =
      wineLabel &&
      !wineLabel.startsWith("Volgt het") &&
      !wineLabel.startsWith("Nog te bepalen");
    if (
      !meal.isBuffet ||
      slot.allowedCourses.includes("amuse") ||
      slot.allowedCourses.includes("na")
    ) {
      events.push({
        id: `${meal.id}-${slot.id}-serve`,
        offsetMinutes: serveOff,
        timeLabel: formatMinutesToHHMM(baseMin + serveOff),
        role: hasWine ? "host" : "kitchen",
        title: `Uitserveren: ${slot.label} — ${recipe.name}`,
        detail: hasWine
          ? `🍷 Schenken: ${wineLabel}`
          : "Direct warm op tafel zetten.",
        chef: slot.assignedChef,
        recipeId: recipe.id,
        slotId: slot.id,
      });
    }
  }

  events.sort((a, b) => a.offsetMinutes - b.offsetMinutes);

  // Flag overlapping oven events with different temperatures (within 25 min)
  const ovenEvents = events.filter((e) => e.ovenTemp);
  for (let i = 0; i < ovenEvents.length; i++) {
    for (let j = i + 1; j < ovenEvents.length; j++) {
      const a = ovenEvents[i];
      const b = ovenEvents[j];
      if (
        a.ovenTemp !== b.ovenTemp &&
        Math.abs(a.offsetMinutes - b.offsetMinutes) <= 25
      ) {
        a.ovenConflict = `Let op: overlapt met ${b.ovenTemp}`;
        b.ovenConflict = `Let op: overlapt met ${a.ovenTemp}`;
      }
    }
  }

  return events;
}
