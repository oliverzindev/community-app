import { NextResponse } from "next/server";
import type { Product } from "@community/shared";
import { currentUser } from "@/lib/server/account";

/** Favoritos da conta. Só a própria pessoa vê e mexe nos seus (sessão + RLS na base de dados). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const H = { "cache-control": "private, no-store" };
const json = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: H });

/** tabela ainda não criada (migração por correr) */
const semTabela = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || /relation .*favorites.* does not exist|could not find the table/i.test(e.message || ""));

async function sessao() {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return { erro: json({ ok: false, code: "AUTH_REQUIRED", error: "Entra na tua conta para usar os favoritos." }, 401) };
  return { supabase, user };
}

/** guarda o cartão do produto (sem a galeria toda, para ficar leve) */
function limpo(p: Product): Product {
  const c = JSON.parse(JSON.stringify(p)) as Product;
  if (Array.isArray(c.images)) c.images = c.images.slice(0, 4);
  return c;
}

export async function GET() {
  const s = await sessao();
  if ("erro" in s) return s.erro;
  const { data, error } = await s.supabase.from("favorites").select("product").order("created_at", { ascending: false }).limit(500);
  if (semTabela(error)) return json({ ok: false, code: "NO_TABLE" }, 503);
  if (error) return json({ ok: false, error: "Não foi possível carregar os favoritos." }, 500);
  return json({ ok: true, items: (data || []).map((r) => r.product) });
}

export async function POST(req: Request) {
  const s = await sessao();
  if ("erro" in s) return s.erro;
  const body = await req.json().catch(() => null);
  const list: Product[] = Array.isArray(body?.items) ? body.items : body?.product ? [body.product] : [];
  const rows = list
    .filter((p) => p && JSON.stringify(p).length <= 15000 && typeof p.id === "string" && p.id.length <= 64 && typeof p.marketplace === "string" && p.marketplace.length <= 32)
    .slice(0, 500)
    .map((p) => ({ user_id: s.user.id, marketplace: p.marketplace, product_id: p.id, product: limpo(p) }));
  if (!rows.length) return json({ ok: false, error: "Produto inválido." }, 400);
  const { error } = await s.supabase.from("favorites").upsert(rows, { onConflict: "user_id,marketplace,product_id", ignoreDuplicates: true });
  if (semTabela(error)) return json({ ok: false, code: "NO_TABLE" }, 503);
  if (error?.message?.includes("FAVORITES_LIMIT")) return json({ ok: false, code: "LIMIT", error: "Chegaste aos 500 favoritos. Remove alguns para guardar mais." }, 409);
  if (error) return json({ ok: false, error: "Não foi possível guardar o favorito." }, 500);
  return json({ ok: true });
}

export async function DELETE(req: Request) {
  const s = await sessao();
  if ("erro" in s) return s.erro;
  const u = new URL(req.url);
  const id = u.searchParams.get("id") || "";
  const m = u.searchParams.get("m") || "";
  if (!id || !m) return json({ ok: false, error: "Pedido inválido." }, 400);
  const { error } = await s.supabase.from("favorites").delete().eq("user_id", s.user.id).eq("marketplace", m).eq("product_id", id);
  if (semTabela(error)) return json({ ok: false, code: "NO_TABLE" }, 503);
  if (error) return json({ ok: false, error: "Não foi possível remover o favorito." }, 500);
  return json({ ok: true });
}
