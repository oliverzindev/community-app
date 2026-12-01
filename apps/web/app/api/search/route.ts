import { NextResponse } from "next/server";
import type { SearchResponse } from "@community/shared";
import { runSearch } from "@/lib/server/search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// A pesquisa envolve o actor externo + traduções; damos margem de tempo à função.
export const maxDuration = 60;

function clampInt(v: unknown, min: number, max: number, def: number) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
}

export async function POST(req: Request) {
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Pedido inválido." } satisfies SearchResponse, { status: 400 });
  }

  const qPt = String(body.q || "").trim().slice(0, 100);
  if (qPt.length < 2) return NextResponse.json({ ok: false, error: "Pesquisa demasiado curta." } satisfies SearchResponse, { status: 400 });

  const marketplace = body.marketplace === "taobao" ? "taobao" : "xianyu"; // Xianyu e Taobao ligados nesta fase
  const sort = ["relevance", "newest", "price_asc", "price_desc"].includes(body.sort) ? body.sort : "relevance";
  const page = clampInt(body.page, 1, 50, 1);

  const { status, body: out } = await runSearch(qPt, marketplace, sort, page);
  return NextResponse.json(out, { status, headers: { "cache-control": "no-store" } });
}
