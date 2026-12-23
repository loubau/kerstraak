import { KerstraakState, Recipe } from "./types";

export function buildMenuContextMarkdown(
  state: KerstraakState,
  allRecipes: Recipe[],
  mcpUrl?: string
): string {
  const recipeMap = new Map<string, Recipe>();
  for (const r of [...allRecipes, ...(state.customRecipes || [])]) {
    recipeMap.set(r.id, r);
  }

  const lines: string[] = [
    `# Kerstraak ${state.year} — Live Menu Context`,
    ``,
    `## Richtlijnen voor 2026`,
    `- Stijl: Verfijnde Franse basis met Chinese & Zuidoost-Aziatische fusion-invloeden, van gerenommeerde chefs/bronnen (Ottolenghi, Bijdendijk, Lindenhoff, Zilveren Lepel, NFK, Fuchsia Dunlop, etc.).`,
    `- Minder overdadig, minder zwaar en budgetvriendelijker dan 2025, maar nog steeds feestelijk en bijzonder.`,
    `- Seizoensgroenten (winter) waar mogelijk.`,
    `- Dieetwensen: Leonie houdt niet van vis, zeevruchten, slakken of orgaanvlees (maximaal 1–2 gerechten verspreid over kerst is prima, die slaat ze over).`,
    `- Vast anker: Ies maakt sowieso knolselderijpuree (knospuree) die bij meerdere gangen/maaltijden als bijgerecht terugkomt.`,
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
