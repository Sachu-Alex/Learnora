import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

let client: ReturnType<typeof createBrowserClient> | null = null;
export const hasSupabaseEnv = () => Boolean(SUPABASE_URL && SUPABASE_KEY);

export function supabase() {
  if (!client) {
    client = createBrowserClient(
      SUPABASE_URL ?? "http://localhost:54321",
      SUPABASE_KEY ?? "missing-key",
    );
  }
  return client;
}
