import { createClient, SupabaseClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { KerstraakState } from "./types";

const STATE_ROW_ID = "kerst-2026";
const LOCAL_STATE_PATH = path.join(process.cwd(), "data", "local-state.json");

let cachedClient: SupabaseClient | null = null;
let memoryFallback: KerstraakState | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

export function getSupabaseServerClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (cachedClient) return cachedClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  cachedClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedClient;
}

export async function loadPersistedState(
  defaultStateFactory: () => KerstraakState
): Promise<{ state: KerstraakState; storageMode: "supabase" | "local" }> {
  const supabase = getSupabaseServerClient();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("kerstraak_state")
        .select("state, updated_at")
        .eq("id", STATE_ROW_ID)
        .maybeSingle();

      if (!error && data?.state) {
        return {
          state: data.state as KerstraakState,
          storageMode: "supabase",
        };
      }

      // First run: seed Supabase automatically
      const initial = defaultStateFactory();
      await supabase.from("kerstraak_state").upsert({
        id: STATE_ROW_ID,
        state: initial,
        updated_at: new Date().toISOString(),
      });
      return { state: initial, storageMode: "supabase" };
    } catch (err) {
      console.error("Supabase read error, falling back to local:", err);
    }
  }

  // Local file fallback (works locally; uses in-memory on read-only serverless FS)
  try {
    if (fs.existsSync(LOCAL_STATE_PATH)) {
      const raw = fs.readFileSync(LOCAL_STATE_PATH, "utf-8");
      const parsed = JSON.parse(raw) as KerstraakState;
      memoryFallback = parsed;
      return { state: parsed, storageMode: "local" };
    }
  } catch (err) {
    console.warn("Local state read failed:", err);
  }

  if (memoryFallback) {
    return { state: memoryFallback, storageMode: "local" };
  }

  const initial = defaultStateFactory();
  memoryFallback = initial;
  try {
    fs.mkdirSync(path.dirname(LOCAL_STATE_PATH), { recursive: true });
    fs.writeFileSync(LOCAL_STATE_PATH, JSON.stringify(initial, null, 2), "utf-8");
  } catch {
    // Ignore on read-only FS
  }
  return { state: initial, storageMode: "local" };
}

export async function savePersistedState(
  state: KerstraakState
): Promise<{ storageMode: "supabase" | "local" }> {
  const nextState: KerstraakState = {
    ...state,
    updatedAt: new Date().toISOString(),
  };

  const supabase = getSupabaseServerClient();
  if (supabase) {
    try {
      const { error } = await supabase.from("kerstraak_state").upsert({
        id: STATE_ROW_ID,
        state: nextState,
        updated_at: nextState.updatedAt,
      });
      if (!error) {
        return { storageMode: "supabase" };
      }
      console.error("Supabase write error:", error);
    } catch (err) {
      console.error("Supabase write exception:", err);
    }
  }

  memoryFallback = nextState;
  try {
    fs.mkdirSync(path.dirname(LOCAL_STATE_PATH), { recursive: true });
    fs.writeFileSync(
      LOCAL_STATE_PATH,
      JSON.stringify(nextState, null, 2),
      "utf-8"
    );
  } catch {
    // Ignore on read-only FS
  }
  return { storageMode: "local" };
}
