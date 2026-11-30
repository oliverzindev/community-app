/* ROTA TEMPORÁRIA de diagnóstico (anúncios sem título). Vai ser removida. */
import { NextResponse } from "next/server";
import { searchRaw } from "@/lib/server/justoneapi";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const KEY = "5b495b95b5d1642576997194";
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  if (sp.get("k") !== KEY) return NextResponse.json({ ok: false }, { status: 404 });
  const r = await searchRaw(sp.get("q") || "macbook pro", Number(sp.get("page") || 2), "");
  const rl = r?.data?.resultList || [];
  const cut = (o: any) => JSON.parse(JSON.stringify(o ?? null, (k, v) => (typeof v === "string" && v.length > 220 ? v.slice(0, 220) : v)));
  const out = rl
    .filter((n: any) => !n?.data?.item?.main?.exContent?.detailParams?.title)
    .slice(0, 2)
    .map((n: any) => {
      const main = n?.data?.item?.main || {};
      const ex = main.exContent || {};
      return { mainKeys: Object.keys(main), exKeys: Object.keys(ex), title: ex.title, richTitle: cut(ex.richTitle), userNickName: ex.userNickName, dp: cut(ex.detailParams), args: cut({ title: main.clickParam?.args?.title, keyword: main.clickParam?.args?.keyword }), item: cut(Object.keys(n?.data?.item || {})) };
    });
  return NextResponse.json({ ok: true, total: rl.length, out });
}
