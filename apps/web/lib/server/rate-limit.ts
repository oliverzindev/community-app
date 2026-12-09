import { createHash } from "node:crypto";
import { createClient as createSb, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/supabase/config";
import { missingFunction } from "@/lib/server/account";

/**
 * Limites de uso das rotas que gastam dinheiro (JustOneAPI, Apify, tradução, visão).
 * Uma pessoa normal nunca chega perto; servem para travar quem tente "farmar" pedidos.
 *
 * Conta na base de dados (função rate_hit, migração 20261204_limites_de_uso.sql).
 * Enquanto a migração não estiver aplicada, conta na memória do servidor (menos exato
 * porque a Vercel corre várias instâncias, mas já trava abusos óbvios).
 */
export const LIMITES = {
  produto: [{ max: 200, s: 3600 }, { max: 1000, s: 86400 }],
  titulos: [{ max: 150, s: 3600 }, { max: 800, s: 86400 }],
  paginas: [{ max: 200, s: 3600 }, { max: 600, s: 86400 }],
  // pedidos com filtros: cada um pode ver até 5 páginas do Xianyu
  filtros: [{ max: 40, s: 3600 }, { max: 150, s: 86400 }],
  loja: [{ max: 20, s: 3600 }, { max: 60, s: 86400 }],
  foto: [{ max: 10, s: 3600 }, { max: 30, s: 86400 }],
  extensao: [{ max: 60, s: 3600 }, { max: 300, s: 86400 }],
  ia: [{ max: 15, s: 3600 }, { max: 40, s: 86400 }]
} as const;
export type Balde = keyof typeof LIMITES;

/**
 * A contagem é feita só pelo servidor, com a chave service_role (função rate_hit_srv).
 * O browser não consegue chamar a função: assim ninguém enche a tabela nem gasta o limite de outra pessoa.
 */
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
let srv: SupabaseClient | null = null;
function servico(): SupabaseClient | null {
  if (!SERVICE || !SUPABASE_URL) return null;
  return (srv ??= createSb(SUPABASE_URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } }));
}

const memoria = new Map<string, number[]>();
function naMemoria(chave: string, max: number, s: number): boolean {
  const agora = Date.now();
  const lista = (memoria.get(chave) || []).filter((t) => agora - t < s * 1000);
  if (lista.length >= max) { memoria.set(chave, lista); return false; }
  lista.push(agora);
  memoria.set(chave, lista);
  if (memoria.size > 5000) for (const k of Array.from(memoria.keys()).slice(0, 1000)) memoria.delete(k);
  return true;
}

/** IP do pedido, guardado só como hash (não fica o IP em claro). */
export function ipHash(req: Request): string {
  // x-real-ip é posto pela Vercel com o IP verdadeiro (quem pede não o consegue trocar)
  const ip = req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "desconhecido";
  return createHash("sha256").update("community-rep|" + ip).digest("hex").slice(0, 32);
}

/** true = pode continuar; false = passou o limite. */
export async function dentroDoLimite(
  _supabase: SupabaseClient | null,
  balde: Balde,
  quem: { uid?: string | null; ip?: string }
): Promise<boolean> {
  const id = quem.uid ? "u:" + quem.uid : "ip:" + (quem.ip || "?");
  for (const [i, { max, s }] of LIMITES[balde].entries()) {
    const nome = `${balde}:${i === 0 ? "h" : "d"}`;
    let ok: boolean | null = null;
    const sb = servico();
    if (sb) {
      const { data, error } = await sb.rpc("rate_hit_srv", { p_key: id, p_bucket: nome, p_max: max, p_window_s: s });
      if (!error) ok = data === true;
      else if (!missingFunction(error)) console.error("[rate]", error.message);
    }
    if (ok === null) ok = naMemoria(`${id}|${nome}`, max, s);
    if (!ok) return false;
  }
  return true;
}

export const MUITOS_PEDIDOS = "Muitos pedidos seguidos. Espera um pouco e tenta de novo.";
