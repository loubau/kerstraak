import { KerstraakState, Recipe } from "./types";

/**
 * Single source of truth for Kerstraak AI Chef, Context Markdown & MCP Server instructions.
 * Any feedback or hard culinary lesson learned by the family MUST be recorded here so
 * the context file, in-app Chef AI, and MCP server instructions always stay 100% identical.
 */
export const KERSTRAAK_SHARED_INSTRUCTIONS = `## Vaste Kerstraak-regels, Lessen & Ingrediënt-afspraken (NOOIT breken)
- **Stijl & Richtlijnen**: Verfijnde Franse basis met Chinese & Zuidoost-Aziatische fusion-invloeden van topchefs/boeken (Ottolenghi, Bijdendijk, Lindenhoff, De Zilveren Lepel, De Nieuwe Franse Keuken [NFK], Fuchsia Dunlop, Fallow London, Gordon Ramsay). Feestelijk en bijzonder, maar minder overdadig/zwaar dan 2025.
- **Dieetwensen Leonie**: Geen vis, zeevruchten, slakken of orgaanvlees (max. 1–2 uitzonderingen verspreid over kerst is prima, die slaat ze over).
- **Vast anker**: Ies maakt knolselderijpuree (knospuree) — komt bij meerdere diners terug als bijgerecht; pas op voor over-dosering op de boodschappenlijst als hij op meerdere dagen staat.
- **CRUCIAAL — Double cream ≠ 35% slagroom**: In Engelse recepten zoals Mary Berry's Bûche de Noël / Yule Log staat *double cream* — dat heeft **45–48% vet** (NOOIT vertalen naar of vervangen door Nederlandse 35% slagroom!). Indien echte double cream niet verkrijgbaar is, gebruik 2 delen 35% slagroom + 1 deel mascarpone.
- **Exacte boekrecepten behouden**: Bewaar bij NFK-recepten (Welsh Rarebit p.31, Sauce Robert p.98 *"De mosterd mag nooit aan de kook komen"*, Sabayon p.427) en *Frankrijks Chef-Koks Presenteren Desserts* p.184 (Gegrilde vijgen met kirsch, crème fraîche, gemalen amandelen) altijd de exacte hoeveelheden en oorspronkelijke bereidingsbeschrijvingen.
- **Lindenhoff Oeufs en cocotte**: Officieel Lindenhoff-recept met wilde spinazie/snijbiet, crème fraîche, dagverse eieren (tip: kwartel- of eendeneieren) en knapperige soldaatjes.
- **1e Kerstdag Hoofdgerecht**: Gordon Ramsay's Beef Wellington met Spiced Port & Orange Cranberry Sauce (vervangt Ree Wellington).
- **Boodschappenlijst-standaard**: Altijd 1 enkel ingrediënt per regel (nooit meerdere producten met "&" of "," combineren), géén snij-instructies in de boodschappenlijst, en altijd expliciete eenheden (\`stengels\`, \`tenen\`, \`stuks\`, \`bosjes\`, \`g\`, \`ml\`, \`el\`, \`tl\` — nooit vage \`2×\`). Houd losse niet-menu boodschappen (Hanos afbakbroden, ovensnacks voor tijdens het koken, ontbijtbeleg, San Daniele, pâté, clotted cream, jam, mousserende wijn) bij onder \`extraGroceries\`.
- **Gang-dosering**: In 6- of 7-gangen diners en het 2e Kerstdag buffet schalen we losse gangen terug via \`portionScale\` (bijv. \`0.75×\`, \`0.6×\`, \`0.5×\`) zodat het volledige basisrecept intact blijft maar er geen overschot wordt ingekocht.`;

export function buildMenuContextMarkdown(
  state: KerstraakState,
  allRecipes: Recipe[],
  mcpUrl?: string
): string {
  const recipeMap = new Map<string, Recipe>();
  for (const r of [...allRecipes, ...(state.customRecipes || [])]) {
    if (!recipeMap.has(r.id)) {
      recipeMap.set(r.id, r);
    }
  }

  const lines: string[] = [
    `# Kerstraak ${state.year} — Live Menu Context`,
    ``,
    KERSTRAAK_SHARED_INSTRUCTIONS,
    ``,
    `## Huidig Menu per Maaltijd`,
  ];

  let leonieAlerts = 0;

  for (const meal of state.meals) {
    const leoniePresent = meal.guests.some(
      (g) => g.toLowerCase() === "leonie"
    );
    lines.push(
      `### ${meal.title} (${meal.dateLabel}) — ${meal.guests.length} gasten: ${meal.guests.join(", ")}`
    );
    if (meal.vibe) lines.push(`*Sfeer: ${meal.vibe}*`);

    for (const slot of meal.slots) {
      const recipe = slot.recipeId ? recipeMap.get(slot.recipeId) : null;
      if (recipe) {
        const flags: string[] = [];
        if (recipe.containsFishSeafood) flags.push("vis/zeevruchten");
        if (recipe.containsOrganMeat) flags.push("orgaanvlees");
        if (leoniePresent && (recipe.containsFishSeafood || recipe.containsOrganMeat)) {
          leonieAlerts++;
        }
        const chefStr = slot.assignedChef ? ` [Kok: ${slot.assignedChef}]` : "";
        const flagStr = flags.length ? ` [Leonie: ${flags.join(", ")}]` : "";
        const wineStr = slot.selectedWine
          ? `${slot.selectedWine} (gekozen${slot.wineBottles ? `, ${slot.wineBottles} flessen` : ""})`
          : `${recipe.winePairing.primary} (suggestie)`;
        lines.push(
          `- **${slot.label}**: ${recipe.name} (${recipe.chefSource})${chefStr} — Wijn: ${wineStr}${flagStr}`
        );
      } else {
        lines.push(`- **${slot.label}**: *(nog open)*`);
      }
    }
    if (meal.notes) lines.push(`- *Notitie*: ${meal.notes}`);
    lines.push("");
  }

  // Include fixed dishes, family votes, and free suggestions
  const fixedIds = state.fixedRecipeIds || [];
  const votes = state.votes || {};
  const votedEntries = Object.entries(votes)
    .map(([id, vmap]) => {
      const ups = Object.entries(vmap).filter(([, v]) => v === 1).map(([n]) => n);
      const downs = Object.entries(vmap).filter(([, v]) => v === -1).map(([n]) => n);
      return { id, name: recipeMap.get(id)?.name || id, ups, downs };
    })
    .filter((x) => x.ups.length > 0 || x.downs.length > 0);

  lines.push(`## Vaste Gerechten & Stemmen van de Familie`);
  if (fixedIds.length > 0) {
    lines.push(
      `- **Vastgezet**: ${fixedIds.map((id) => recipeMap.get(id)?.name || id).join(", ")}`
    );
  }
  for (const v of votedEntries) {
    lines.push(
      `- ${v.name}: 👍 ${v.ups.join(", ") || "-"}${v.downs.length ? ` · 👎 ${v.downs.join(", ")}` : ""}`
    );
  }
  if ((state.customRecipes || []).length > 0) {
    lines.push(
      `- **Eigen voorstellen**: ${(state.customRecipes || [])
        .map((r) => `${r.name} (${r.suggestedBy || "familie"})`)
        .join(", ")}`
    );
  }
  const reviewEntries = Object.entries(state.reviewNotes || {}).filter(
    ([, note]) => note && note.trim().length > 0
  );
  if (reviewEntries.length > 0) {
    lines.push(``);
    lines.push(`## Lessen & Notities voor Kerstraak '27 (Live Feedback)`);
    for (const [rid, note] of reviewEntries) {
      lines.push(`- **${recipeMap.get(rid)?.name || rid}**: ${note.trim()}`);
    }
  }
  lines.push("");

  lines.push(
    `## Dieet-check Leonie`,
    `Aantal gerechten met vis/zeevruchten/orgaanvlees waar Leonie bij is: ${leonieAlerts} (richtlijn: max 1–2).`,
    ``
  );

  if (mcpUrl) {
    lines.push(
      `## Live MCP Server`,
      `Je kunt dit Kerstraak-menu direct uitlezen en aanpassen via de MCP server op:`,
      `\`${mcpUrl}\``,
      `Beschikbare MCP-tools: \`get_menu_2026\`, \`get_votes_and_suggestions\`, \`search_recipes\`, \`get_recipe_details\`, \`set_course_dish\`, \`assign_dish_chef\`, \`toggle_fixed_dish\`, \`update_meal_guests\`, \`get_shopping_list\`, \`add_custom_recipe\`.`
    );
  }

  return lines.join("\n");
}
