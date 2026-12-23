import { CourseType, KerstraakState, Recipe } from "@/lib/types";
import { RECIPES_2026 } from "./recipes-2026";
import { RECIPES_CHINESE_FINE } from "./recipes-chinese";
import { RECIPES_FALLOW } from "./recipes-fallow";
import { RECIPES_ARCHIVE_A } from "./recipes-archive-a";
import { RECIPES_ARCHIVE_B } from "./recipes-archive-b";
import { RECIPE_FALLBACK_VIDEO_URLS, RECIPE_IMAGES } from "./recipe-images";

export const ALL_RECIPES: Recipe[] = [
  ...RECIPES_2026,
  ...RECIPES_CHINESE_FINE,
  ...RECIPES_FALLOW,
  ...RECIPES_ARCHIVE_A,
  ...RECIPES_ARCHIVE_B,
].map((r) => ({
  ...r,
  imageUrl: r.imageUrl || RECIPE_IMAGES[r.id],
  sourceUrl:
    r.sourceUrl && !r.sourceUrl.includes("youtube.com/@")
      ? r.sourceUrl
      : RECIPE_FALLBACK_VIDEO_URLS[r.id] || r.sourceUrl,
}));

export const COURSE_LABELS: Record<CourseType, string> = {
  hapje: "Hapje",
  amuse: "Amuse",
  voor: "Voorgerecht",
  soep: "Soep",
  tussen: "Tussengerecht",
  spoom: "Spoom",
  hoofd: "Hoofdgerecht",
  bij: "Bijgerecht",
  ontbijt: "Ontbijt / Brunch",
  na: "Dessert",
};

export const PHOTO_SHORTLIST: {
  book: string;
  page: string;
  dish: string;
  recipeId: string;
  reason: string;
}[] = [
  {
    book: "Bij Bijdendijk Thuis",
    page: "p. 139",
    dish: "Nems (loempiaatjes van Elsa)",
    recipeId: "arch-nems-bijdendijk",
    reason: "Exacte verhoudingen vulling & nuoc cham staan niet online.",
  },
  {
    book: "Bij Bijdendijk Thuis",
    page: "p. 222",
    dish: "Wortels met za'atar & geitenkaassaus",
    recipeId: "arch-wortels-zaatar",
    reason: "Exacte boter/za'atar-verhouding bij de wortelsapreductie.",
  },
  {
    book: "Bij Bijdendijk Thuis",
    page: "p. 379",
    dish: "Citroen meringuetaart",
    recipeId: "arch-citroen-meringuetaart",
    reason: "Exacte patisserie-grammen van Joris staan niet online.",
  },
  {
    book: "De Zilveren Lepel",
    page: "p. 461",
    dish: "Gevulde uien",
    recipeId: "arch-gevulde-uien",
    reason: "Ter check van bindmiddel naast jullie vegetarische brunoise.",
  },
  {
    book: "De Zilveren Lepel",
    page: "index",
    dish: "Kalfsschenkel in cider",
    recipeId: "arch-kalfsschenkel-cider",
    reason: "Exacte hoeveelheid cider, calvados en room.",
  },
  {
    book: "De Nieuwe Franse Keuken (NFK)",
    page: "p. 31",
    dish: "Hamsoufflés & Welsh rarebit",
    recipeId: "arch-hamsouffles",
    reason: "Specifieke NL-editie verhoudingen bechamel/kaas.",
  },
  {
    book: "De Nieuwe Franse Keuken (NFK)",
    page: "p. 37",
    dish: "Escargots in artisjokpuree met amandel",
    recipeId: "arch-escargots-artisjok",
    reason: "Exacte verhouding artisjokpuree en room.",
  },
  {
    book: "De Nieuwe Franse Keuken (NFK)",
    page: "p. 98",
    dish: "Sauce Robert",
    recipeId: "arch-varkenswangen-sauce-robert",
    reason: "Exacte verhouding witte wijn, mosterd en jus.",
  },
  {
    book: "De Nieuwe Franse Keuken (NFK)",
    page: "p. 248",
    dish: "Gesmoorde kalfszwezerik",
    recipeId: "arch-zwezerik-nfk",
    reason: "Exacte smoortijd en fond/wijn-verhouding.",
  },
  {
    book: "'Het Kookboek' (Melet & Zwarts)",
    page: "p. 58",
    dish: "Trio Tomaten met Schelvislevermayonaise",
    recipeId: "arch-trio-tomaten-schelvislever",
    reason: "Exacte chef-verhoudingen van de drie tomatenbereidingen.",
  },
  {
    book: "'Koken met een Ster' (Loeb)",
    page: "p. 185",
    dish: "Terrine van wilde paddenstoelen",
    recipeId: "arch-paddenstoelenterrine",
    reason: "Check of kalfsvlees/room/gelatine exact klopt.",
  },
  {
    book: "'Frankrijks Chef-Koks Presenteren Desserts'",
    page: "p. 184",
    dish: "Gegrilde vijgen met amandelsabayon",
    recipeId: "arch-vijgen-amandelsabayon",
    reason: "Exacte likeur/wijn en amandelverwerking in de sabayon.",
  },
];

export function createDefaultState2026(prefillAll = false): KerstraakState {
  const pick = (id: string) => (prefillAll ? id : null);
  return {
    year: 2026,
    allGuests: [
      "Tom",
      "Ies",
      "Maxim",
      "Leonie",
      "Lou",
      "Fiona",
      "Lisa",
      "Piet",
      "Gabriël",
      "Lana",
      "Joas",
      "Mauries",
    ],
    meals: [
      {
        id: "kerstavond",
        title: "Kerstavond",
        shortTitle: "Kerstavond",
        subtitle: "Lichter Frans-Aziatisch Kerstdiner",
        dateLabel: "24 dec",
        vibe: "Verfijnd, fris-winterig & Frans-Aziatisch — bijzonder zonder te zwaar te worden",
        guests: ["Tom", "Ies", "Maxim", "Leonie", "Lou", "Fiona"],
        notes: "Lou & Fiona schuiven aan! Bûche de Noël is traditie en Ies' knospuree staat vast.",
        slots: [
          {
            id: "ka-amuse",
            label: "Amuse / Hapje",
            allowedCourses: ["amuse", "hapje"],
            recipeId: pick("2026-sichuan-comte-gougeres"),
          },
          {
            id: "ka-voor",
            label: "Voorgerecht / Soep",
            allowedCourses: ["voor", "soep"],
            recipeId: pick("2026-pastinaaksoep-citroengras"),
          },
          {
            id: "ka-tussen",
            label: "Tussengerecht",
            allowedCourses: ["tussen", "voor"],
            recipeId: pick("2026-koningsoesterzwam-miso-boter"),
          },
          {
            id: "ka-hoofd",
            label: "Hoofdgerecht",
            allowedCourses: ["hoofd"],
            recipeId: pick("2026-eendenborst-vijfkruiden-bloedsinaasappel"),
          },
          {
            id: "ka-bij-1",
            label: "Bijgerecht 1 (Ies' Knospuree)",
            allowedCourses: ["bij"],
            recipeId: "ies-knospuree",
            assignedChef: "Ies",
          },
          {
            id: "ka-bij-2",
            label: "Bijgerecht 2 (Groente)",
            allowedCourses: ["bij"],
            recipeId: pick("2026-spruitjes-steranijs-grapefruit"),
          },
          {
            id: "ka-na",
            label: "Dessert (Traditie)",
            allowedCourses: ["na"],
            recipeId: "arch-buche-mary-berry",
            assignedChef: "Ies",
          },
        ],
      },
      {
        id: "kerstdag1_brunch",
        title: "1e Kerstdag Brunch",
        shortTitle: "1e Brunch",
        subtitle: "Kerstochtend aan tafel",
        dateLabel: "25 dec · Ochtend",
        vibe: "Warm, geurig & ontspannen met zelfgebakken brood en lichte brunchgerechten",
        guests: ["Tom", "Ies", "Maxim", "Leonie", "Lou", "Fiona"],
        notes: "Lou & Fiona zijn erbij voor de kerstbrunch.",
        slots: [
          {
            id: "k1b-1",
            label: "Warm Brunchgerecht",
            allowedCourses: ["ontbijt", "tussen"],
            recipeId: pick("2026-miso-paddenstoelen-roerei-brioche"),
          },
          {
            id: "k1b-2",
            label: "Brood / Bakkerij",
            allowedCourses: ["ontbijt", "bij"],
            recipeId: pick("arch-ottolenghi-kadetjes"),
          },
          {
            id: "k1b-3",
            label: "Extra / Beleg & Zoet",
            allowedCourses: ["ontbijt", "hapje"],
            recipeId: pick("arch-verse-boter-jammetjes"),
          },
        ],
      },
      {
        id: "kerstdag1_diner",
        title: "1e Kerstdag Diner",
        shortTitle: "1e Diner",
        subtitle: "Intiem 4-persoons kerstdiner",
        dateLabel: "25 dec · Avond",
        vibe: "Klassiek met subtiele Aziatische toets — rustig koken voor z'n vieren",
        guests: ["Tom", "Ies", "Maxim", "Leonie"],
        notes: "Met z'n vieren (Tom, Ies, Maxim, Leonie). Knospuree van Ies past hier perfect opnieuw bij!",
        slots: [
          {
            id: "k1d-amuse",
            label: "Amuse / Hapje",
            allowedCourses: ["amuse", "hapje"],
            recipeId: pick("2026-tarochips-eend-miso"),
          },
          {
            id: "k1d-voor",
            label: "Voorgerecht",
            allowedCourses: ["voor", "soep"],
            recipeId: pick("2026-paddenstoelen-misobouillon"),
          },
          {
            id: "k1d-tussen",
            label: "Tussengerecht",
            allowedCourses: ["tussen", "voor"],
            recipeId: pick("arch-ballontine-spitskool-cantharel"),
          },
          {
            id: "k1d-hoofd",
            label: "Hoofdgerecht",
            allowedCourses: ["hoofd"],
            recipeId: pick("2026-gordon-ramsay-beef-wellington"),
          },
          {
            id: "k1d-bij-1",
            label: "Bijgerecht 1 (Ies' Knospuree)",
            allowedCourses: ["bij"],
            recipeId: "ies-knospuree",
            assignedChef: "Ies",
          },
          {
            id: "k1d-bij-2",
            label: "Bijgerecht 2 (Groente)",
            allowedCourses: ["bij"],
            recipeId: pick("2026-witlof-honing-mosterd-miso"),
          },
          {
            id: "k1d-na",
            label: "Dessert",
            allowedCourses: ["na"],
            recipeId: pick("2026-gepocheerde-peren-kardemom-earl-grey"),
          },
        ],
      },
      {
        id: "kerstdag2_ontbijt",
        title: "2e Kerstdag Ontbijt",
        shortTitle: "2e Ontbijt",
        subtitle: "Rustig opstarten voor de grote avond",
        dateLabel: "26 dec · Ochtend",
        vibe: "Simpel, warm en gezellig met z'n vieren voor de buffet-voorbereiding",
        guests: ["Tom", "Ies", "Maxim", "Leonie"],
        notes: "Gewoon met z'n vieren, niet te zwaar zodat er energie overblijft voor 2e Kerstdag avond.",
        slots: [
          {
            id: "k2o-1",
            label: "Ontbijt 1",
            allowedCourses: ["ontbijt"],
            recipeId: pick("arch-scones-zilveren-lepel"),
          },
          {
            id: "k2o-2",
            label: "Ontbijt 2",
            allowedCourses: ["ontbijt", "hapje"],
            recipeId: pick("arch-bruschetta-burrata-paddenstoel"),
          },
        ],
      },
      {
        id: "kerstdag2_diner",
        title: "2e Kerstdag Diner",
        shortTitle: "2e Buffet",
        subtitle: "Feestelijk Sharing & Buffet (~10 personen)",
        dateLabel: "26 dec · Avond",
        vibe: "Volle tafel, veel vooruit te maken, Aziatisch-Frans delen & borrelen",
        isBuffet: true,
        guests: [
          "Tom",
          "Ies",
          "Maxim",
          "Leonie",
          "Lou",
          "Fiona",
          "Piet",
          "Gabriël",
          "Lana",
          "Joas",
        ],
        notes: "Lou & Fiona zijn weer terug (~10 eters). Fiona maakt lams-selderij-wortel jiaozi! Amuse en dessert apart; de rest vrij als buffet met centerpiece en restjes.",
        slots: [
          {
            id: "k2d-amuse",
            label: "Amuse (apart vooraf)",
            allowedCourses: ["amuse", "hapje"],
            recipeId: pick("2026-sichuan-comte-gougeres"),
          },
          {
            id: "k2d-fiona-jiaozi",
            label: "Fiona's Jiaozi (vast)",
            allowedCourses: ["voor", "tussen", "hoofd", "hapje"],
            recipeId: "fiona-jiaozi-lam-selderij-wortel",
            assignedChef: "Fiona",
          },
          {
            id: "k2d-centerpiece",
            label: "Buffet Centerpiece",
            allowedCourses: ["hoofd"],
            recipeId: pick("cn-siu-yuk-krokant-buikspek"),
          },
          {
            id: "k2d-buffet-1",
            label: "Buffet Schaal 1 (Vrij)",
            allowedCourses: ["hoofd", "tussen", "bij", "voor", "hapje"],
            recipeId: pick("cn-donggu-ba-caidan"),
          },
          {
            id: "k2d-buffet-2",
            label: "Buffet Schaal 2 (Vrij)",
            allowedCourses: ["bij", "voor", "tussen", "hoofd", "hapje"],
            recipeId: pick("arch-prei-miso-salsa"),
          },
          {
            id: "k2d-buffet-knos",
            label: "Buffet Schaal 3 (Knospuree / Restjes)",
            allowedCourses: ["bij", "voor", "tussen", "hoofd", "hapje"],
            recipeId: "ies-knospuree",
            assignedChef: "Ies",
          },
          {
            id: "k2d-restjes",
            label: "Restjes eerdere dagen",
            allowedCourses: ["bij", "voor", "tussen", "hoofd", "hapje"],
            recipeId: "kerst-restjes-hergebruik",
          },
          {
            id: "k2d-na",
            label: "Dessert (apart)",
            allowedCourses: ["na"],
            recipeId: pick("cn-bing-tang-winterpeer"),
          },
        ],
      },
    ],
    votes: {},
    fixedRecipeIds: [
      "ies-knospuree",
      "arch-buche-mary-berry",
      "fiona-jiaozi-lam-selderij-wortel",
    ],
    checkedShoppingItems: {},
    pantryItems: {},
    customRecipes: [],
    updatedAt: new Date().toISOString(),
  };
}
