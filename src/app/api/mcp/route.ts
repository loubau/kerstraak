import { NextResponse } from "next/server";
import { ALL_RECIPES, createDefaultState2026 } from "@/data/recipes";
import { buildMenuContextMarkdown } from "@/lib/ai-context";
import { getCourseCoverage, rankRecipesForVotingPool } from "@/lib/scoring";
import { buildShoppingList } from "@/lib/shopping";
import { loadPersistedState, savePersistedState } from "@/lib/supabase";
import { CourseType, MealId, Recipe } from "@/lib/types";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id",
};

const MCP_TOOLS = [
  {
    name: "get_menu_2026",
    description:
      "Haalt het volledige live Kerstraak 2026 menu op, inclusief gasten per maaltijd, gekozen gerechten, wijnpairings en Leonie dieet-alerts.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "search_recipes",
    description:
      "Doorzoekt alle Kerstraak-recepten (2021-2025 archief + nieuwe 2026 Frans-Aziatische voorstellen) op gang, zoekterm, vegetarisch of Leonie-proof.",
    inputSchema: {
      type: "object",
      properties: {
        course: {
          type: "string",
          description:
            "Filter op gang: hapje, amuse, voor, soep, tussen, spoom, hoofd, bij, ontbijt, na",
        },
        query: { type: "string", description: "Zoekterm op naam, chef of tag" },
        leonieProofOnly: {
          type: "boolean",
          description: "Alleen gerechten zonder vis/zeevruchten/orgaanvlees",
        },
        onlyNew2026: {
          type: "boolean",
          description: "Alleen nieuwe 2026 fusion-recepten",
        },
      },
    },
  },
  {
    name: "get_recipe_details",
    description:
      "Geeft volledige ingrediënten (eventueel geschaald op aantal gasten), bereidingsstappen, chef-tips en wijnadvies voor één recept.",
    inputSchema: {
      type: "object",
      properties: {
        recipeId: { type: "string", description: "ID van het recept" },
        guests: {
          type: "number",
          description: "Optioneel aantal eters om ingrediënten op te schalen",
        },
      },
      required: ["recipeId"],
    },
  },
  {
    name: "set_course_dish",
    description:
      "Past een gerecht in een specifieke gang van het 2026 menu aan (slaat direct op in Supabase/state).",
    inputSchema: {
      type: "object",
      properties: {
        mealId: {
          type: "string",
          enum: [
            "kerstavond",
            "kerstdag1_brunch",
            "kerstdag1_diner",
            "kerstdag2_ontbijt",
            "kerstdag2_diner",
          ],
        },
        slotId: {
          type: "string",
          description: "ID van de gang-slot (zie get_menu_2026)",
        },
        recipeId: {
          type: "string",
          description: "ID van het nieuwe recept (of leeg/null om te legen)",
        },
      },
      required: ["mealId", "slotId"],
    },
  },
  {
    name: "update_meal_guests",
    description: "Werkt de gastenlijst bij voor een specifieke kerstmaaltijd.",
    inputSchema: {
      type: "object",
      properties: {
        mealId: {
          type: "string",
          enum: [
            "kerstavond",
            "kerstdag1_brunch",
            "kerstdag1_diner",
            "kerstdag2_ontbijt",
            "kerstdag2_diner",
          ],
        },
        guests: {
          type: "array",
          items: { type: "string" },
          description: "Volledige lijst namen voor deze maaltijd",
        },
      },
      required: ["mealId", "guests"],
    },
  },
  {
    name: "get_shopping_list",
    description:
      "Genereert de automatische, op gastenaantal geschaalde en gegroepeerde boodschappenlijst voor het huidige 2026 menu.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_votes_and_suggestions",
    description:
      "Haalt alle vaste gerechten, familie-stemmen (👍/👎 per persoon), eigen voorstellen, overlap-ranking en over/onderbezette gangen op — ideaal om menuvoorstellen te shuffelen.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "assign_dish_chef",
    description: "Wijst toe wie er verantwoordelijk is voor een gerecht in een maaltijdslot.",
    inputSchema: {
      type: "object",
      properties: {
        mealId: {
          type: "string",
          enum: [
            "kerstavond",
            "kerstdag1_brunch",
            "kerstdag1_diner",
            "kerstdag2_ontbijt",
            "kerstdag2_diner",
          ],
        },
        slotId: { type: "string" },
        chefName: { type: "string", description: "Naam van de kok (of leeg om te wissen)" },
      },
      required: ["mealId", "slotId"],
    },
  },
  {
    name: "toggle_fixed_dish",
    description: "Zet een gerecht vast (als zekerheidje) of haalt het van vast af.",
    inputSchema: {
      type: "object",
      properties: {
        recipeId: { type: "string" },
        fixed: { type: "boolean" },
      },
      required: ["recipeId", "fixed"],
    },
  },
  {
    name: "add_custom_recipe",
    description: "Voegt een nieuw gerecht of familie-idee toe aan de Kerstraak 2026 catalogus.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        courses: { type: "array", items: { type: "string" } },
        chefSource: { type: "string" },
        sourceUrl: { type: "string" },
        imageUrl: { type: "string" },
        servings: { type: "number" },
        prepAhead: { type: "string" },
        chefTip: { type: "string" },
        isVegetarian: { type: "boolean" },
        ingredients: { type: "array", items: { type: "object" } },
        steps: { type: "array", items: { type: "string" } },
        winePairing: { type: "object" },
      },
      required: ["name", "courses"],
    },
  },
  {
    name: "update_recipe",
    description:
      "Past elk bestaand recept (ingebouwd of eigen voorstel) live aan: naam, gangen, ingrediënten, stappen, chefTip, prepAhead, wijnadvies, bronlink of foto. Slaat direct op in Supabase/state.",
    inputSchema: {
      type: "object",
      properties: {
        recipeId: { type: "string", description: "ID van het aan te passen recept" },
        name: { type: "string" },
        courses: { type: "array", items: { type: "string" } },
        servings: { type: "number" },
        prepAhead: { type: "string" },
        chefTip: { type: "string" },
        sourceUrl: { type: "string" },
        imageUrl: { type: "string" },
        isVegetarian: { type: "boolean" },
        containsFishSeafood: { type: "boolean" },
        containsOrganMeat: { type: "boolean" },
        ingredients: { type: "array", items: { type: "object" } },
        steps: { type: "array", items: { type: "string" } },
        winePairing: { type: "object" },
      },
      required: ["recipeId"],
    },
  },
  {
    name: "set_tentative_day",
    description: "Zet of wist een voorlopige dag/maaltijd bij een gerecht op het stemmen-bord.",
    inputSchema: {
      type: "object",
      properties: {
        recipeId: { type: "string" },
        mealId: {
          type: "string",
          enum: [
            "kerstavond",
            "kerstdag1_brunch",
            "kerstdag1_diner",
            "kerstdag2_ontbijt",
            "kerstdag2_diner",
          ],
        },
      },
      required: ["recipeId"],
    },
  },
];

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  return NextResponse.json(
    {
      name: "kerstraak-2026-mcp",
      version: "1.0.0",
      protocol: "MCP Streamable HTTP (JSON-RPC 2.0 via POST)",
      endpoint: url.toString(),
      tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
    },
    { headers: CORS_HEADERS }
  );
}

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

function rpcOk(id: string | number | null | undefined, result: unknown) {
  return NextResponse.json(
    { jsonrpc: "2.0", id: id ?? null, result },
    { headers: CORS_HEADERS }
  );
}

function rpcError(
  id: string | number | null | undefined,
  code: number,
  message: string
) {
  return NextResponse.json(
    { jsonrpc: "2.0", id: id ?? null, error: { code, message } },
    { status: 200, headers: CORS_HEADERS }
  );
}

export async function POST(request: Request) {
  let body: JsonRpcRequest;
  try {
    body = (await request.json()) as JsonRpcRequest;
  } catch {
    return rpcError(null, -32700, "Parse error: invalid JSON");
  }

  const { id, method, params = {} } = body;

  if (method === "initialize") {
    return rpcOk(id, {
      protocolVersion: "2025-03-26",
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
      },
      serverInfo: {
        name: "kerstraak-2026",
        version: "1.0.0",
      },
    });
  }

  if (method === "notifications/initialized" || method === "ping") {
    return rpcOk(id, {});
  }

  if (method === "tools/list") {
    return rpcOk(id, { tools: MCP_TOOLS });
  }

  if (method === "resources/list") {
    return rpcOk(id, {
      resources: [
        {
          uri: "kerstraak://menu/2026",
          name: "Kerstraak 2026 Live Menu (Markdown)",
          mimeType: "text/markdown",
          description: "Volledig overzicht van het 2026 kerstmenu, gasten en wijnadvies.",
        },
      ],
    });
  }

  if (method === "resources/read") {
    const { state } = await loadPersistedState(createDefaultState2026);
    const md = buildMenuContextMarkdown(state, ALL_RECIPES);
    return rpcOk(id, {
      contents: [
        {
          uri: "kerstraak://menu/2026",
          mimeType: "text/markdown",
          text: md,
        },
      ],
    });
  }

  if (method === "tools/call") {
    const toolName = String(params.name || "");
    const args = (params.arguments || {}) as Record<string, unknown>;
    const { state } = await loadPersistedState(createDefaultState2026);
    const overrides = state.recipeOverrides || {};
    const allRecipes: Recipe[] = [...ALL_RECIPES, ...(state.customRecipes || [])].map(
      (r) => (overrides[r.id] ? { ...r, ...overrides[r.id], id: r.id } : r)
    );
    const recipeMap = new Map(allRecipes.map((r) => [r.id, r]));

    if (toolName === "get_menu_2026") {
      const summary = state.meals.map((m) => ({
        id: m.id,
        title: m.title,
        dateLabel: m.dateLabel,
        guestCount: m.guests.length,
        guests: m.guests,
        notes: m.notes,
        slots: m.slots.map((s) => {
          const r = s.recipeId ? recipeMap.get(s.recipeId) : null;
          return {
            slotId: s.id,
            label: s.label,
            allowedCourses: s.allowedCourses,
            recipeId: s.recipeId,
            recipeName: r?.name ?? null,
            assignedChef: s.assignedChef ?? null,
            chefSource: r?.chefSource ?? null,
            winePrimary: r?.winePairing.primary ?? null,
            leonieWarning: Boolean(
              r && (r.containsFishSeafood || r.containsOrganMeat)
            ),
          };
        }),
      }));
      return rpcOk(id, {
        content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
      });
    }

    if (toolName === "search_recipes") {
      const course = args.course ? String(args.course) as CourseType : null;
      const query = args.query ? String(args.query).toLowerCase() : "";
      const leonieProofOnly = Boolean(args.leonieProofOnly);
      const onlyNew2026 = Boolean(args.onlyNew2026);

      const matches = allRecipes
        .filter((r) => (!course ? true : r.courses.includes(course)))
        .filter((r) =>
          !leonieProofOnly ? true : !r.containsFishSeafood && !r.containsOrganMeat
        )
        .filter((r) => (!onlyNew2026 ? true : Boolean(r.isNew2026)))
        .filter((r) => {
          if (!query) return true;
          return (
            r.name.toLowerCase().includes(query) ||
            r.chefSource.toLowerCase().includes(query) ||
            r.styleTags.some((t) => t.toLowerCase().includes(query))
          );
        })
        .map((r) => ({
          id: r.id,
          name: r.name,
          courses: r.courses,
          yearsUsed: r.yearsUsed,
          isNew2026: Boolean(r.isNew2026),
          chefSource: r.chefSource,
          winePrimary: r.winePairing.primary,
          isVegetarian: r.isVegetarian,
          leonieWarning: r.containsFishSeafood || r.containsOrganMeat,
        }));

      return rpcOk(id, {
        content: [{ type: "text", text: JSON.stringify(matches, null, 2) }],
      });
    }

    if (toolName === "get_recipe_details") {
      const r = recipeMap.get(String(args.recipeId || ""));
      if (!r) {
        return rpcOk(id, {
          isError: true,
          content: [{ type: "text", text: "Recept niet gevonden." }],
        });
      }
      const targetGuests =
        typeof args.guests === "number" && args.guests > 0
          ? args.guests
          : r.servings;
      const factor = targetGuests / (r.servings || 4);
      const scaled = {
        ...r,
        scaledForGuests: targetGuests,
        ingredients: r.ingredients.map((i) => ({
          ...i,
          scaledAmount:
            i.amount !== null ? Math.round(i.amount * factor * 10) / 10 : null,
        })),
      };
      return rpcOk(id, {
        content: [{ type: "text", text: JSON.stringify(scaled, null, 2) }],
      });
    }

    if (toolName === "set_course_dish") {
      const mealId = String(args.mealId) as MealId;
      const slotId = String(args.slotId);
      const recipeId = args.recipeId ? String(args.recipeId) : null;

      const meal = state.meals.find((m) => m.id === mealId);
      if (!meal) {
        return rpcOk(id, {
          isError: true,
          content: [{ type: "text", text: `Maaltijd '${mealId}' niet gevonden.` }],
        });
      }
      const slot = meal.slots.find((s) => s.id === slotId);
      if (!slot) {
        return rpcOk(id, {
          isError: true,
          content: [{ type: "text", text: `Slot '${slotId}' niet gevonden.` }],
        });
      }
      if (recipeId) {
        const recipe = recipeMap.get(recipeId);
        if (!recipe) {
          return rpcOk(id, {
            isError: true,
            content: [{ type: "text", text: `Recept '${recipeId}' niet gevonden.` }],
          });
        }
        const fits = recipe.courses.some((c) => slot.allowedCourses.includes(c));
        if (!fits) {
          return rpcOk(id, {
            isError: true,
            content: [
              {
                type: "text",
                text: `Recept '${recipe.name}' (${recipe.courses.join(
                  "/"
                )}) past niet op positie '${slot.label}' (${slot.allowedCourses.join(
                  "/"
                )}).`,
              },
            ],
          });
        }
      }

      slot.recipeId = recipeId;
      await savePersistedState(state);
      return rpcOk(id, {
        content: [
          {
            type: "text",
            text: `Aangepast: ${meal.title} → ${slot.label} is nu ${
              recipeId ? recipeMap.get(recipeId)?.name : "(leeg)"
            }.`,
          },
        ],
      });
    }

    if (toolName === "update_meal_guests") {
      const mealId = String(args.mealId) as MealId;
      const guests = Array.isArray(args.guests)
        ? args.guests.map((g) => String(g).trim()).filter(Boolean)
        : [];
      const meal = state.meals.find((m) => m.id === mealId);
      if (!meal) {
        return rpcOk(id, {
          isError: true,
          content: [{ type: "text", text: `Maaltijd '${mealId}' niet gevonden.` }],
        });
      }
      meal.guests = guests;
      for (const g of guests) {
        if (!state.allGuests.includes(g)) state.allGuests.push(g);
      }
      await savePersistedState(state);
      return rpcOk(id, {
        content: [
          {
            type: "text",
            text: `Gasten voor ${meal.title} bijgewerkt (${guests.length}): ${guests.join(
              ", "
            )}.`,
          },
        ],
      });
    }

    if (toolName === "get_shopping_list") {
      const list = buildShoppingList(state, allRecipes);
      return rpcOk(id, {
        content: [{ type: "text", text: JSON.stringify(list, null, 2) }],
      });
    }

    if (toolName === "get_votes_and_suggestions") {
      const coverage = getCourseCoverage(state, allRecipes);
      const ranked = rankRecipesForVotingPool(state, allRecipes)
        .filter(
          (i) =>
            i.isFixed ||
            i.upvoters.length > 0 ||
            i.downvoters.length > 0 ||
            i.recipe.isUserSuggestion
        )
        .map((i) => ({
          recipeId: i.recipe.id,
          name: i.recipe.name,
          courses: i.recipe.courses,
          isFixed: i.isFixed,
          tentativeDay: state.tentativeDays?.[i.recipe.id] || null,
          upvoters: i.upvoters,
          downvoters: i.downvoters,
          sharedIngredients: i.sharedIngredients,
          sharedWineLabel: i.sharedWineLabel,
          sourceUrl: i.recipe.sourceUrl || null,
        }));
      return rpcOk(id, {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              { courseCoverage: coverage, activeVotesAndFixed: ranked },
              null,
              2
            ),
          },
        ],
      });
    }

    if (toolName === "assign_dish_chef") {
      const meal = state.meals.find((m) => m.id === String(args.mealId));
      const slot = meal?.slots.find((s) => s.id === String(args.slotId));
      if (!meal || !slot) {
        return rpcOk(id, {
          isError: true,
          content: [{ type: "text", text: "Maaltijd of slot niet gevonden." }],
        });
      }
      slot.assignedChef = args.chefName ? String(args.chefName).trim() : null;
      await savePersistedState(state);
      return rpcOk(id, {
        content: [
          {
            type: "text",
            text: `Kok voor ${meal.title} → ${slot.label} is nu: ${slot.assignedChef || "(geen)"}.`,
          },
        ],
      });
    }

    if (toolName === "toggle_fixed_dish") {
      const rid = String(args.recipeId || "");
      const fixed = Boolean(args.fixed);
      const current = state.fixedRecipeIds || [];
      state.fixedRecipeIds = fixed
        ? Array.from(new Set([...current, rid]))
        : current.filter((x) => x !== rid);
      await savePersistedState(state);
      return rpcOk(id, {
        content: [
          {
            type: "text",
            text: `Recept '${rid}' is nu ${fixed ? "vastgezet" : "niet meer vast"}.`,
          },
        ],
      });
    }

    if (toolName === "add_custom_recipe") {
      const name = String(args.name || "").trim();
      const courses = (Array.isArray(args.courses) ? args.courses : ["voor"]) as CourseType[];
      if (!name) {
        return rpcOk(id, {
          isError: true,
          content: [{ type: "text", text: "Naam is verplicht." }],
        });
      }
      const newRecipe: Recipe = {
        id: `mcp-${Date.now()}`,
        name,
        courses,
        yearsUsed: [2026],
        isNew2026: true,
        isUserSuggestion: true,
        suggestedBy: "AI / MCP",
        chefSource: String(args.chefSource || "Voorstel via MCP"),
        sourceUrl: args.sourceUrl ? String(args.sourceUrl) : undefined,
        imageUrl: args.imageUrl ? String(args.imageUrl) : undefined,
        verifiedStatus: "estimated",
        styleTags: ["2026", "MCP Voorstel"],
        servings: typeof args.servings === "number" ? args.servings : 6,
        prepAhead: args.prepAhead ? String(args.prepAhead) : undefined,
        chefTip: String(args.chefTip || "Toegevoegd via MCP."),
        containsFishSeafood: false,
        containsOrganMeat: false,
        isVegetarian: Boolean(args.isVegetarian),
        ingredients: Array.isArray(args.ingredients)
          ? (args.ingredients as Recipe["ingredients"])
          : [],
        steps: Array.isArray(args.steps)
          ? (args.steps as string[])
          : ["Zie bronlink of vul bereidingswijze aan."],
        winePairing:
          args.winePairing && typeof args.winePairing === "object"
            ? (args.winePairing as Recipe["winePairing"])
            : {
                primary: "Nog te bepalen",
                alternatives: [],
                notes: "Afstemmen op overige gangen.",
              },
      };
      state.customRecipes = [newRecipe, ...(state.customRecipes || [])];
      await savePersistedState(state);
      return rpcOk(id, {
        content: [
          {
            type: "text",
            text: `Toegevoegd aan catalogus: ${newRecipe.name} (id: ${newRecipe.id}).`,
          },
        ],
      });
    }

    if (toolName === "update_recipe") {
      const rid = String(args.recipeId || "");
      const existing = recipeMap.get(rid);
      if (!existing) {
        return rpcOk(id, {
          isError: true,
          content: [{ type: "text", text: `Recept '${rid}' niet gevonden.` }],
        });
      }
      const patch: Partial<Recipe> = {};
      if (typeof args.name === "string") patch.name = args.name;
      if (Array.isArray(args.courses)) patch.courses = args.courses as CourseType[];
      if (typeof args.servings === "number") patch.servings = args.servings;
      if (typeof args.prepAhead === "string") patch.prepAhead = args.prepAhead;
      if (typeof args.chefTip === "string") patch.chefTip = args.chefTip;
      if (typeof args.sourceUrl === "string") patch.sourceUrl = args.sourceUrl;
      if (typeof args.imageUrl === "string") patch.imageUrl = args.imageUrl;
      if (typeof args.isVegetarian === "boolean") patch.isVegetarian = args.isVegetarian;
      if (typeof args.containsFishSeafood === "boolean") patch.containsFishSeafood = args.containsFishSeafood;
      if (typeof args.containsOrganMeat === "boolean") patch.containsOrganMeat = args.containsOrganMeat;
      if (Array.isArray(args.ingredients)) patch.ingredients = args.ingredients as Recipe["ingredients"];
      if (Array.isArray(args.steps)) patch.steps = args.steps as string[];
      if (args.winePairing && typeof args.winePairing === "object") {
        patch.winePairing = args.winePairing as Recipe["winePairing"];
      }

      const customIdx = (state.customRecipes || []).findIndex((r) => r.id === rid);
      if (customIdx >= 0) {
        state.customRecipes[customIdx] = { ...state.customRecipes[customIdx], ...patch, id: rid };
      } else {
        state.recipeOverrides = {
          ...(state.recipeOverrides || {}),
          [rid]: { ...(state.recipeOverrides?.[rid] || {}), ...patch },
        };
      }
      await savePersistedState(state);
      return rpcOk(id, {
        content: [
          {
            type: "text",
            text: `Recept '${patch.name || existing.name}' (${rid}) bijgewerkt!`,
          },
        ],
      });
    }

    if (toolName === "set_tentative_day") {
      const rid = String(args.recipeId || "");
      const mealId = args.mealId ? (String(args.mealId) as MealId) : null;
      const nextDays = { ...(state.tentativeDays || {}) };
      if (!mealId) delete nextDays[rid];
      else nextDays[rid] = mealId;
      state.tentativeDays = nextDays;
      await savePersistedState(state);
      return rpcOk(id, {
        content: [
          {
            type: "text",
            text: `Voorlopige dag voor '${rid}' is nu: ${mealId || "(geen)"}.`,
          },
        ],
      });
    }

    return rpcError(id, -32601, `Onbekende tool: ${toolName}`);
  }

  return rpcError(id, -32601, `Method not found: ${method}`);
}
