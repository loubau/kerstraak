import { Recipe } from "./types";

export function normalizeSearchText(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Matches a recipe against a user search query using accent-insensitive
 * substring matching across title, chef, tags, wine, years, and ALL ingredients.
 * Multi-word queries require every token to match somewhere in the recipe.
 */
export function matchesRecipeQuery(recipe: Recipe, rawQuery: string): boolean {
  const q = normalizeSearchText(rawQuery.trim());
  if (!q) return true;

  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  const haystack = normalizeSearchText(
    [
      recipe.name,
      recipe.chefSource,
      ...recipe.styleTags,
      recipe.winePairing.primary,
      ...(recipe.winePairing.alternatives || []),
      ...recipe.yearsUsed.map(String),
      ...recipe.ingredients.map((i) => `${i.item} ${i.note || ""}`),
    ].join(" ")
  );

  return tokens.every((tok) => haystack.includes(tok));
}
