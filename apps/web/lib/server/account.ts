import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export interface Quota {
  plan: string;
  plan_name: string;
  limit: number;
  used: number;
  remaining: number;
  resets_at: string;
  is_admin: boolean;
}

/** Sessão de quem fez o pedido (lida dos cookies e validada no Supabase). */
export async function currentUser(): Promise<{ supabase: SupabaseClient | null; user: User | null }> {
  const supabase = createClient();
  if (!supabase) return { supabase: null, user: null };
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user ?? null };
}

/** true quando a migração da base de dados ainda não foi corrida (função em falta). */
export function missingFunction(err: { code?: string; message?: string } | null): boolean {
  return !!err && (err.code === "PGRST202" || err.code === "42883" || /could not find the function/i.test(err.message || ""));
}

export async function getQuota(supabase: SupabaseClient): Promise<Quota | null> {
  const { data, error } = await supabase.rpc("search_quota");
  if (error) {
    if (!missingFunction(error)) console.error("[quota]", error.message);
    return null;
  }
  return (data as Quota) ?? null;
}
