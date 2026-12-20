import { createClient, SupabaseClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { KerstraakState } from "./types";

const STATE_ROW_ID = "kerst-2026";
const REDIS_KEY = "kerstraak:state:2026";
const LOCAL_STATE_PATH = path.join(process.cwd(), "data", "local-state.json");

let cachedClient: SupabaseClient | null = null;
let memoryFallback: KerstraakState | null = null;

function getRedisRestConfig(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) return { url: url.replace(/\/$/, ""), token };
  return null;
}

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

async function redisGetState(): Promise<KerstraakState | null> {
  const cfg = getRedisRestConfig();
  if (!cfg) return null;
  const res = await fetch(`${cfg.url}/get/${encodeURIComponent(REDIS_KEY)}`, {
    headers: { Authorization: `Bearer ${cfg.token}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Redis GET failed: ${res.status}`);
  const data = (await res.json()) as { result?: string | null };
  if (!data.result) return null;
  return JSON.parse(data.result) as KerstraakState;
}

async function redisSetState(state: KerstraakState): Promise<void> {
  const cfg = getRedisRestConfig();
  if (!cfg) return;
  const res = await fetch(`${cfg.url}/set/${encodeURIComponent(REDIS_KEY)}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "text/plain",
    },
    body: JSON.stringify(state),
  });
  if (!res.ok) throw new Error(`Redis SET failed: ${res.status}`);
}

export async function loadPersistedState(
  defaultStateFactory: () => KerstraakState
): Promise<{ state: KerstraakState; storageMode: "supabase" | "local" }> {
  // 1. Upstash Redis / Vercel KV (1-click free storage inside Vercel!)
  if (getRedisRestConfig()) {
    try {
      const existing = await redisGetState();
      if (existing) {
        return { state: existing, storageMode: "supabase" };
      }
      const initial = defaultStateFactory();
      await redisSetState(initial);
      return { state: initial, storageMode: "supabase" };
    } catch (err) {
      console.error("Redis read error, falling back:", err);
    }
  }

  // 2. Supabase (works in a dedicated or shared existing free project)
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

  // 3. Local file fallback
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

  if (getRedisRestConfig()) {
    try {
      await redisSetState(nextState);
      return { storageMode: "supabase" };
    } catch (err) {
      console.error("Redis write error:", err);
    }
  }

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
