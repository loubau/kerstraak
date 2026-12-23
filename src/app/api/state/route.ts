import { NextResponse } from "next/server";
import { createDefaultState2026 } from "@/data/recipes";
import { loadPersistedState, savePersistedState } from "@/lib/supabase";
import { KerstraakState } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const { state, storageMode } = await loadPersistedState(
    createDefaultState2026
  );
  return NextResponse.json({
    state,
    storageMode,
    geminiEnabled: Boolean(process.env.GEMINI_API_KEY),
  });
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as {
      state?: KerstraakState;
      baseUpdatedAt?: string;
    };
    if (!body?.state || !Array.isArray(body.state.meals)) {
      return NextResponse.json(
        { error: "Ongeldige menustatus." },
        { status: 400 }
      );
    }

    let stateToSave: KerstraakState = body.state;

    // #4 Conflict-free merge when another device saved newer updates concurrently
    if (body.baseUpdatedAt) {
      const { state: current } = await loadPersistedState(
        createDefaultState2026
      );
      if (current.updatedAt && current.updatedAt !== body.baseUpdatedAt) {
        const unionById = <T extends { id: string }>(
          incoming: T[] = [],
          existing: T[] = []
        ): T[] => {
          const seen = new Set(incoming.map((x) => x.id));
          return [...incoming, ...existing.filter((x) => !seen.has(x.id))];
        };
        stateToSave = {
          ...body.state,
          checkedShoppingItems: {
            ...(current.checkedShoppingItems || {}),
            ...(body.state.checkedShoppingItems || {}),
          },
          pantryItems: {
            ...(current.pantryItems || {}),
            ...(body.state.pantryItems || {}),
          },
          pantryNotes: {
            ...(current.pantryNotes || {}),
            ...(body.state.pantryNotes || {}),
          },
          reviewNotes: {
            ...(current.reviewNotes || {}),
            ...(body.state.reviewNotes || {}),
          },
          completedTimelineSteps: {
            ...(current.completedTimelineSteps || {}),
            ...(body.state.completedTimelineSteps || {}),
          },
          recipeOverrides: {
            ...(current.recipeOverrides || {}),
            ...(body.state.recipeOverrides || {}),
          },
          customRecipes: unionById(
            body.state.customRecipes || [],
            current.customRecipes || []
          ),
          extraGroceries: unionById(
            body.state.extraGroceries || [],
            current.extraGroceries || []
          ),
        };
      }
    }

    const updatedAt = new Date().toISOString();
    const { storageMode } = await savePersistedState({
      ...stateToSave,
      updatedAt,
    });
    return NextResponse.json({
      ok: true,
      storageMode,
      updatedAt,
      state: { ...stateToSave, updatedAt },
    });
  } catch (error) {
    console.error("Failed to save Kerstraak state:", error);
    return NextResponse.json(
      { error: "Opslaan mislukt." },
      { status: 500 }
    );
  }
}
