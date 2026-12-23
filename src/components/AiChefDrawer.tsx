"use client";

import React, { useMemo, useState } from "react";
import {
  X,
  Sparkles,
  Send,
  Copy,
  Check,
  ExternalLink,
  Plug,
  Bot,
  Loader2,
} from "lucide-react";
import { KerstraakState, Recipe } from "@/lib/types";
import { buildMenuContextMarkdown } from "@/lib/ai-context";
import { useBodyScrollLock } from "@/lib/use-scroll-lock";

interface AiChefDrawerProps {
  open: boolean;
  onClose: () => void;
  state: KerstraakState;
  allRecipes: Recipe[];
  geminiEnabled: boolean;
}

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

const QUICK_PROMPTS = [
  "Check de balans van ons hele 2026 menu: is het niet te zwaar en Leonie-proof?",
  "Geef een praktisch prep-schema van 23 t/m 26 december voor dit menu.",
  "Stel 3 vervangende lichtere Frans-Aziatische voorgerechten voor op Kerstavond.",
  "Welke 4 wijnen kunnen we het slimst over meerdere gangen hergebruiken om budget te besparen?",
];

export function AiChefDrawer({
  open,
  onClose,
  state,
  allRecipes,
  geminiEnabled,
}: AiChefDrawerProps) {
  const [tab, setTab] = useState<"chat" | "mcp">(geminiEnabled ? "chat" : "mcp");
  useBodyScrollLock(open);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "assistant",
      content:
        "Hoi! Ik ben jullie Kerstraak '26 Chef & Sommelier. Ik ken jullie actuele menu, alle gasten per maaltijd, Leonie's dieetwensen en Ies' knospuree. Waar kan ik mee meedenken?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedMcp, setCopiedMcp] = useState(false);

  const mcpUrl = useMemo(() => {
    if (typeof window === "undefined") return "https://jouw-kerstraak.vercel.app/api/mcp";
    return `${window.location.origin}/api/mcp`;
  }, []);

  const contextPrompt = useMemo(() => {
    const md = buildMenuContextMarkdown(state, allRecipes, mcpUrl);
    return `${md}\n\n---\nHelp mij als chef & sommelier met dit Kerstraak 2026 menu. Als je MCP ondersteunt, verbind dan direct met ${mcpUrl} zodat je gerechten, gasten en boodschappen live kunt lezen en aanpassen!`;
  }, [state, allRecipes, mcpUrl]);

  if (!open) return null;

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    const nextMessages: ChatMsg[] = [
      ...messages,
      { role: "user", content: trimmed },
    ];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              data.error ||
              "Kon geen verbinding maken met Gemini. Probeer het tabblad 'Eigen AI & MCP'!",
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.reply },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Netwerkfout bij het aanroepen van de Chef AI.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleCopyContextAndOpen(targetUrl?: string) {
    navigator.clipboard.writeText(contextPrompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
    if (targetUrl) {
      // Browsers block claude.ai & gemini.google.com inside iframes (X-Frame-Options: DENY),
      // so we open a neat side-by-side popup window while keeping Kerstraak visible!
      window.open(
        targetUrl,
        "kerstraak-ai-assistant",
        "width=520,height=780,noopener,noreferrer"
      );
    }
  }

  function handleCopyMcpConfig() {
    const snippet = JSON.stringify(
      {
        mcpServers: {
          kerstraak2026: {
            url: mcpUrl,
          },
        },
      },
      null,
      2
    );
    navigator.clipboard.writeText(snippet);
    setCopiedMcp(true);
    setTimeout(() => setCopiedMcp(false), 2500);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col bg-[#FAF7F2] shadow-2xl border-l border-[#E5DBC9]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5DBC9] bg-[#1B3A2D] px-5 py-4 text-[#FAF7F2]">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-[#E5C17B]" />
            <div>
              <h2 className="font-serif text-lg font-semibold leading-tight">
                Chef &amp; Sommelier AI
              </h2>
              <p className="text-[11px] text-[#C5D6CD]">
                Live gekoppeld aan Kerstraak {state.year} + MCP Server
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#C5D6CD] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex border-b border-[#E5DBC9] bg-white px-4 pt-2 gap-2">
          <button
            type="button"
            onClick={() => setTab("mcp")}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
              tab === "mcp"
                ? "border-[#1B3A2D] text-[#1B3A2D]"
                : "border-transparent text-[#7A6F63] hover:text-[#1E1C1A]"
            }`}
          >
            <Plug className="h-3.5 w-3.5" /> Eigen AI (Claude / Gemini) &amp; MCP
          </button>
          <button
            type="button"
            onClick={() => setTab("chat")}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
              tab === "chat"
                ? "border-[#1B3A2D] text-[#1B3A2D]"
                : "border-transparent text-[#7A6F63] hover:text-[#1E1C1A]"
            }`}
          >
            <Bot className="h-3.5 w-3.5" /> Directe Gemini Chat
            {geminiEnabled && (
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
            )}
          </button>
        </div>

        {/* Tab 1: BYO AI + Live MCP */}
        {tab === "mcp" && (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Quick launch for family members with their own Gemini/Claude */}
            <div className="rounded-2xl border border-[#E5DBC9] bg-white p-4 space-y-3">
              <h3 className="font-serif text-base font-semibold text-[#1E1C1A]">
                Start direct met je eigen Gemini of Claude
              </h3>
              <p className="text-xs text-[#5A5147] leading-relaxed">
                Klik hieronder om de <strong>volledige live menucontext</strong> (alle 5 maaltijden, gasten, Leonie-alerts &amp; MCP-link) te kopiëren en direct Gemini of Claude in een zijvenster te openen. Plak met <kbd className="rounded bg-[#EFE8DC] px-1.5 py-0.5 font-mono text-[10px]">Ctrl/Cmd + V</kbd> en begin meteen!
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() =>
                    handleCopyContextAndOpen("https://gemini.google.com/app")
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1B3A2D] px-3.5 py-2.5 text-xs font-semibold text-[#FAF7F2] hover:bg-[#142D22] transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Kopieer &amp; Open Gemini
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyContextAndOpen("https://claude.ai/new")
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#7C2332] px-3.5 py-2.5 text-xs font-semibold text-[#FAF7F2] hover:bg-[#611B27] transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Kopieer &amp; Open Claude
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleCopyContextAndOpen()}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#DED4C4] bg-[#FAF7F2] py-2 text-xs font-medium text-[#4A423A] hover:bg-[#EFE8DC]"
              >
                {copiedPrompt ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" /> Context +
                    MCP prompt gekopieerd!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Alleen startup-prompt
                    kopiëren
                  </>
                )}
              </button>
              <p className="text-[11px] text-[#8C8073]">
                Tip: Claude.ai en Gemini blokkeren ingebedde iframes om veiligheidsredenen, daarom opent deze knop een handig zwevend zijvenster naast Kerstraak.
              </p>
            </div>

            {/* Real Live MCP Server Card */}
            <div className="rounded-2xl border border-[#1B3A2D]/25 bg-[#1B3A2D]/[0.04] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-base font-semibold text-[#1B3A2D] flex items-center gap-1.5">
                  <Plug className="h-4 w-4" /> Live MCP Server Endpoint
                </h3>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                  Streamable HTTP
                </span>
              </div>
              <p className="text-xs text-[#4A423A] leading-relaxed">
                Koppel Antigravity, Claude of elke andere MCP-client direct aan deze URL. Je AI kan dan live het menu lezen, gerechten wisselen, gasten bijwerken en de boodschappenlijst opvragen:
              </p>
              <div className="rounded-xl bg-[#1E1C1A] p-3 font-mono text-[11px] text-[#FAF7F2] break-all">
                {mcpUrl}
              </div>
              <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-[#1B3A2D]">
                {[
                  "get_menu_2026",
                  "get_votes_and_suggestions",
                  "search_recipes",
                  "set_course_dish",
                  "assign_dish_chef",
                  "toggle_fixed_dish",
                  "get_shopping_list",
                  "add_custom_recipe",
                  "update_recipe",
                  "set_tentative_day",
                ].map((t) => (
                  <span
                    key={t}
                    className="rounded bg-white border border-[#D8CCB8] px-2 py-0.5"
                  >
                    {t}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={handleCopyMcpConfig}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#D8CCB8] px-3 py-1.5 text-xs font-semibold text-[#1B3A2D] hover:bg-[#FAF7F2]"
              >
                {copiedMcp ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" /> MCP
                    JSON-config gekopieerd!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Kopieer MCP config JSON
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: Built-in Zero-Login Gemini Chat */}
        {tab === "chat" && (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {!geminiEnabled && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                  <strong>Nog niet geactiveerd:</strong> Zet een gratis{" "}
                  <code className="font-mono">GEMINI_API_KEY</code> (via Google
                  AI Studio) in je Vercel Environment Variables, dan kan de hele
                  familie hier zonder eigen abonnement of login chatten! Tot die
                  tijd werkt het tabblad <strong>Eigen AI &amp; MCP</strong> al
                  direct.
                </div>
              )}

              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${
                    m.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-[#1B3A2D] text-[#FAF7F2]"
                        : "bg-white border border-[#E5DBC9] text-[#1E1C1A]"
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-2 text-xs text-[#6B6156] px-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Chef &amp; Sommelier denkt mee...
                </div>
              )}

              {messages.length <= 1 && (
                <div className="pt-2 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8C8073]">
                    Snelle vragen
                  </p>
                  {QUICK_PROMPTS.map((q, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="block w-full rounded-xl border border-[#E5DBC9] bg-white px-3 py-2 text-left text-xs text-[#3E3832] hover:border-[#1B3A2D]/50 hover:bg-[#F5F1E8] transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="border-t border-[#E5DBC9] bg-white p-3 flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Stel een vraag over menu, wijn of voorbereiding..."
                className="flex-1 rounded-xl border border-[#DED4C4] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#1E1C1A] focus:border-[#1B3A2D] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B3A2D] text-white hover:bg-[#142D22] disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
