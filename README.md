# Kerstraak '26 — Interactieve Kerstmenu Planner

Een interactieve Next.js + Supabase web-app (klaar voor Vercel) waarmee jullie samen het Kerstraak 2026 menu samenstellen:
- **Alle 5 kerstmaaltijden** (*Kerstavond*, *1e Kerstdag Brunch*, *1e Kerstdag Diner*, *2e Kerstdag Ontbijt*, *2e Kerstdag Diner / Buffet*) met klikbare gastenlijst per maaltijd.
- **Gang-gefilterde dropdowns** met alle recepten uit 2021–2025 + 18 nieuwe 2026 Frans-Aziatische fusionrecepten (geen soepen bij het dessert!).
- **Leonie dieet-bewaking** & **Ies' Knospuree** als herbruikbaar anker.
- **Automatische boodschappenlijst**, live opgeteld & geschaald op het aantal gasten per maaltijd, gegroepeerd per winkelcategorie.
- **Sommelier Wijnkaart** met wijnadvies per gerecht & geschat aantal flessen.
- **Live MCP Server (`/api/mcp`)** + **Chef AI Drawer** (directe Gemini chat via `GEMINI_API_KEY` én 1-klik launcher voor je eigen Claude/Gemini account).

## Deployen op Vercel + Supabase (2 minuten)

1. **Supabase tabel aanmaken**:
   - Open je Supabase project → **SQL Editor** → plak en run [`supabase/schema.sql`](./supabase/schema.sql).
2. **Vercel Environment Variables instellen**:
   - `NEXT_PUBLIC_SUPABASE_URL` — je Supabase Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — je Supabase `anon` key
   - `GEMINI_API_KEY` *(optioneel, gratis via Google AI Studio)* — zet deze aan zodat de hele familie zonder inloggen de ingebouwde Gemini Chef & Sommelier chat kan gebruiken.
3. **Deploy**:
   - Push naar GitHub of run `npx vercel` vanuit de `kerstraak/` map.

## Live MCP Server koppelen (Claude / Antigravity)

Zodra de app live staat (of lokaal op `http://localhost:3000`), is de MCP server direct bereikbaar op:
```text
https://<jouw-app>.vercel.app/api/mcp
```
Beschikbare MCP tools: `get_menu_2026`, `search_recipes`, `get_recipe_details`, `set_course_dish`, `update_meal_guests`, `get_shopping_list`.
