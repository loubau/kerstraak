export type CourseType =
  | "hapje"
  | "amuse"
  | "voor"
  | "soep"
  | "tussen"
  | "spoom"
  | "hoofd"
  | "bij"
  | "ontbijt"
  | "na";

export type StoreCategory =
  | "Groente & Fruit"
  | "Vlees & Gevogelte"
  | "Vis & Zeevruchten"
  | "Zuivel & Kaas"
  | "Bakkerij & Brood"
  | "Aziatische Toko"
  | "Kruideniers & Conserven"
  | "Drank & Wijn";

export interface Ingredient {
  item: string;
  amount: number | null;
  unit: string;
  category: StoreCategory;
  note?: string;
}

export interface WinePairing {
  primary: string;
  alternatives: string[];
  notes: string;
  bottlesPer6Guests?: number;
}

export interface Recipe {
  id: string;
  name: string;
  courses: CourseType[];
  yearsUsed: number[];
  isNew2026?: boolean;
  isUserSuggestion?: boolean;
  suggestedBy?: string;
  chefSource: string;
  sourceUrl?: string;
  imageUrl?: string;
  bookPhotos?: string[];
  bookReference?: string;
  verifiedStatus: "verified" | "estimated";
  needsBookPhoto?: boolean;
  styleTags: string[];
  servings: number;
  prepAhead?: string;
  chefTip: string;
  containsFishSeafood: boolean;
  containsOrganMeat: boolean;
  isVegetarian: boolean;
  isSignatureAnchor?: boolean;
  ingredients: Ingredient[];
  steps: string[];
  winePairing: WinePairing;
}

export type MealId =
  | "kerstavond"
  | "kerstdag1_brunch"
  | "kerstdag1_diner"
  | "kerstdag2_ontbijt"
  | "kerstdag2_diner";

export interface CourseSlot {
  id: string;
  label: string;
  allowedCourses: CourseType[];
  recipeId: string | null;
  assignedChef?: string | null; // Who is in charge of cooking this dish
  selectedWine?: string | null; // Chosen wine pairing for this course (overrides suggestion)
  wineBottles?: number | null; // Optional custom bottle count
  portionScale?: number; // 1 = full recipe, 0.75 = gang-portie, 0.6 = klein, 0.5 = half
  note?: string;
}

export interface MealPlan {
  id: MealId;
  title: string;
  shortTitle?: string;
  subtitle: string;
  dateLabel: string;
  vibe: string;
  isBuffet?: boolean;
  guests: string[];
  slots: CourseSlot[];
  notes: string;
  /** Target seating / start time in HH:MM, e.g. "19:00" */
  dinnerStartTime?: string;
}

export type VoteValue = 1 | -1;

export interface ExtraGroceryItem {
  id: string;
  item: string;
  amount: string;
  category: StoreCategory;
  note?: string;
  addedBy?: string;
}

export interface KerstraakState {
  year: number;
  allGuests: string[];
  meals: MealPlan[];
  /** recipeId -> { [guestName]: 1 (thumbs up) | -1 (thumbs down) } */
  votes: Record<string, Record<string, VoteValue>>;
  /** recipeIds marked as fixed / "a given" for 2026 */
  fixedRecipeIds: string[];
  /** Optional tentative day/meal tag per recipe on the voting board */
  tentativeDays?: Record<string, MealId>;
  /** Live overrides to any built-in recipe (editable via MCP or UI) */
  recipeOverrides?: Record<string, Partial<Recipe>>;
  checkedShoppingItems: Record<string, boolean>;
  pantryItems: Record<string, boolean>;
  /** Partial stock notes per shopping item key, e.g. "al 1 kg in huis" */
  pantryNotes?: Record<string, string>;
  /** Post-cooking feedback & lessons per recipeId for Kerstraak '27 */
  reviewNotes?: Record<string, string>;
  /** Shared checkmarks for timeline / sommelier draaiboek steps */
  completedTimelineSteps?: Record<string, boolean>;
  extraGroceries?: ExtraGroceryItem[];
  customRecipes: Recipe[];
  updatedAt: string;
}

export interface AggregatedShoppingItem {
  key: string;
  item: string;
  category: StoreCategory;
  totalAmount: number | null;
  unit: string;
  displayAmount: string;
  usedIn: { mealTitle: string; recipeName: string; guestCount: number }[];
  notes: string[];
  extraId?: string;
}
