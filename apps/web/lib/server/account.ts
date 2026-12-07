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
  period?: "day" | "week" | "month";
  is_admin: boolean;
}

/** Sessão de quem fez o pedido (lida dos cookies e validada no Supabase). */
export async function currentUser(): Promise<{ supabase: SupabaseClient | null; user: User | null }> {
  const supabase = await createClient();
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

/** Plano pago (ou admin)? Usado para as funções Pro (foto, páginas >2, IA). Na dúvida, não. */
export async function userIsPro(supabase: SupabaseClient): Promise<boolean> {
  const q = await getQuota(supabase);
  return !!q && (q.plan === "pro" || q.is_admin);
}

/** No Grátis vê-se até esta página da API (2 páginas do site × 3 páginas da API). */
/** Grátis: só a 1.ª página do site (2 páginas da API = 20 produtos). */
export const FREE_MAX_API_PAGE = 2;

/**
 * Últimas pesquisas desta conta (termos diferentes, mais recentes primeiro), para o feed "Para ti".
 * Lê só as linhas da própria pessoa (RLS); fica igual em qualquer dispositivo onde entre.
 */
export async function recentSearches(supabase: SupabaseClient, max = 4): Promise<string[]> {
  const { data, error } = await supabase
    .from("search_log")
    .select("q")
    .eq("counted", true)
    .eq("marketplace", "xianyu")
    .order("created_at", { ascending: false })
    .limit(40);
  if (error || !data) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const row of data as { q: string }[]) {
    const k = row.q.trim().toLowerCase();
    if (k.length < 2 || seen.has(k)) continue;
    seen.add(k);
    out.push(row.q.trim());
    if (out.length >= max) break;
  }
  return out;
}
