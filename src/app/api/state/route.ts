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
    const body = (await request.json()) as { state?: KerstraakState };
    if (!body?.state || !Array.isArray(body.state.meals)) {
      return NextResponse.json(
        { error: "Ongeldige menustatus." },
        { status: 400 }
      );
    }

    const { storageMode } = await savePersistedState(body.state);
    return NextResponse.json({
      ok: true,
      storageMode,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Failed to save Kerstraak state:", error);
    return NextResponse.json(
      { error: "Opslaan mislukt." },
      { status: 500 }
    );
  }
}
