import { NextResponse } from "next/server";
import { ALL_RECIPES, createDefaultState2026 } from "@/data/recipes";
import { buildMenuContextMarkdown } from "@/lib/ai-context";
import { loadPersistedState } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Er is nog geen GEMINI_API_KEY ingesteld op de server. Gebruik het tabblad 'Eigen AI / MCP' om direct met je eigen Gemini- of Claude-account te chatten met alle menucontext!",
        geminiEnabled: false,
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as { messages?: ChatMessage[] };
    const messages = body.messages || [];
    if (messages.length === 0) {
      return NextResponse.json({ error: "Geen bericht ontvangen." }, { status: 400 });
    }

    const { state } = await loadPersistedState(createDefaultState2026);
    const contextMd = buildMenuContextMarkdown(state, ALL_RECIPES);

    const systemPrompt = `Je bent de persoonlijke Chef & Sommelier van familie-kerstapp "Kerstraak 2026".
Spreek Nederlands (met culinaire termen in het Frans/Aziatisch waar gepast).
Wees warm, scherp, praktisch en beknopt (geen eindeloze lappen tekst).
Je kent het LIVE menu van 2026, alle gasten per maaltijd, Leonie's dieetwensen (geen vis/zeevruchten/slakken/orgaanvlees, max 1-2 uitzonderingen verspreid), en Ies' vaste knospuree-anker.
Geef concreet wijnadvies, balans-checks (niet te zwaar/duur), prep-schema's of voorstellen voor gerecht-wissels uit de catalogus of nieuwe Frans-Aziatische topchef-recepten.

${contextMd}`;

    const contents = messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1024,
          },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      console.error("Gemini API error:", res.status, errText);
      return NextResponse.json(
        { error: `Gemini API fout (${res.status}). Controleer je API key.` },
        { status: 502 }
      );
    }

    const data = await res.json();
    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "Sorry, ik kon geen antwoord genereren.";

    return NextResponse.json({ reply });
  } catch (err) {
    console.error("Chat route error:", err);
    return NextResponse.json(
      { error: "Er ging iets mis bij het aanroepen van Gemini." },
      { status: 500 }
    );
  }
}
