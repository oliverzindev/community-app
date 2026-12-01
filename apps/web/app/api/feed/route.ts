import { NextResponse } from "next/server";
import { runSearch } from "@/lib/server/search";

/**
 * Feed "Para ti" da página inicial: GET /api/feed?q=termo&page=1.
 * Igual à pesquisa (Xianyu, relevância), mas a resposta fica em cache na CDN da Vercel
 * durante 30 min (e serve a versão antiga até 6 h enquanto atualiza). Assim, muita gente a
 * ver os mesmos termos não gasta um pedido pago à API por visita.
 */
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim().toLowerCase().slice(0, 60);
  const page = Math.max(1, Math.min(5, Math.round(Number(url.searchParams.get("page")) || 1)));
  if (q.length < 2) return NextResponse.json({ ok: false, error: "Termo em falta." }, { status: 400 });
  const { status, body } = await runSearch(q, "xianyu", "relevance", page);
  const cache = body.ok && body.items?.length ? "public, max-age=300, s-maxage=1800, stale-while-revalidate=21600" : "no-store";
  return NextResponse.json(body, { status, headers: { "cache-control": cache } });
}
