/* ROTA TEMPORÁRIA de diagnóstico (ordenação + campos de estado). Vai ser removida. */
import { NextResponse } from "next/server";
import { searchRaw } from "@/lib/server/justoneapi";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const KEY = "b6a32eddc7822304248f53ad";

function prices(resp: any) {
  const rl = resp?.data?.resultList || [];
  return rl
    .map((n: any) => {
      const a = n?.data?.item?.main?.clickParam?.args || {};
      const t = Number(a.publishTime);
      return t ? new Date(t).toISOString().slice(0, 10) : null;
    })
    .filter(Boolean)
    .slice(0, 10);
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  if (sp.get("k") !== KEY) return NextResponse.json({ ok: false }, { status: 404 });
  const q = sp.get("q") || "iphone 15";
  if (sp.get("mode") === "fields") {
    const r = await searchRaw(q, 1);
    const rl = r?.data?.resultList || [];
    const items = rl.slice(0, 6).map((n: any) => {
      const main = n?.data?.item?.main || {};
      const ex = main.exContent || {};
      const strip = (o: any) => JSON.parse(JSON.stringify(o || {}, (k, v) => (typeof v === "string" && v.length > 160 ? v.slice(0, 160) : v)));
      return { ex: strip({ ...ex, detailParams: undefined, dislikeFeedback: undefined }), dp: strip(ex.detailParams), args: strip(main.clickParam?.args) };
    });
    return NextResponse.json({ ok: true, items });
  }
  const sorts = (sp.get("sorts") || "").split(",");
  const out: Record<string, unknown> = {};
  for (const s of sorts) {
    try { out[s || "(vazio)"] = prices(await searchRaw(q, 1, s)); }
    catch (e: any) { out[s || "(vazio)"] = "ERRO " + (e?.code || "") + " " + String(e?.message || "").slice(0, 120); }
  }
  return NextResponse.json({ ok: true, out });
}
