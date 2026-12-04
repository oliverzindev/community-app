import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import type { Product } from "@community/shared";
import { runSearchBlock } from "@/lib/server/search";
import { dayFeedTerms, lisbonDay } from "@/lib/feed-terms";

/**
 * Feed do dia da página inicial: 12 termos escolhidos pela data, 1.ª página de cada, já traduzidos.
 * Igual para toda a gente durante o dia → fica guardado (Data Cache + CDN) e abre logo.
 * Custo: ~12 chamadas por dia, pagas só pelo primeiro pedido do dia.
 */
export const runtime = "nodejs";
export const maxDuration = 60;

type Dia = { ok: boolean; day: string; terms: [string, string][]; items: (Product & { feedTerm: string })[] };

async function montar(day: string): Promise<Dia> {
  const terms = dayFeedTerms(day);
  const res = await Promise.all(terms.map(([zh]) => runSearchBlock(zh, "xianyu", "relevance", 1, 1, zh, 12000).catch(() => null)));
  // intercala: 1.º de cada termo, depois o 2.º de cada…
  const listas = res.map((r, i) => (r?.body.ok ? (r.body.items || []).map((it) => ({ ...it, feedTerm: terms[i][0] })) : []));
  const items: Dia["items"] = [];
  const seen = new Set<string>();
  for (let k = 0; k < Math.max(0, ...listas.map((l) => l.length)); k++)
    for (const l of listas) {
      const p = l[k];
      if (p && !seen.has(p.id)) (seen.add(p.id), items.push(p));
    }
  if (items.length < 20) throw new Error("feed do dia incompleto"); // não guarda um feed partido
  return { ok: true, day, terms, items };
}

/** true quando quase todos os títulos vieram traduzidos (só então o feed fica guardado o dia todo) */
const traduzido = (d: Dia) => d.items.filter((i) => i.titlePt && i.titlePt !== i.title).length >= d.items.length * 0.9;

export async function GET() {
  const day = lisbonDay();
  try {
    const dia = await unstable_cache(
      async () => {
        const d = await montar(day);
        if (!traduzido(d)) throw new Error("títulos por traduzir"); // não guarda o feed em chinês
        return d;
      },
      ["feed-dia-v2", day],
      { revalidate: 86400 }
    )();
    return NextResponse.json(dia, { headers: { "cache-control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch {
    // tradução em baixo: mostra o feed na mesma (as páginas já pagas vêm da cache), mas só por pouco tempo
    try {
      const d = await montar(day);
      return NextResponse.json(d, { headers: { "cache-control": "public, max-age=60, s-maxage=120" } });
    } catch {}
    return NextResponse.json({ ok: false, day, terms: [], items: [] }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
