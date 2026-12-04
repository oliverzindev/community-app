import { NextResponse } from "next/server";
import { CANAL, videosDoCanal } from "@/lib/server/youtube";

/** Últimos vídeos e Shorts do canal, para as notificações do site (lista pública, em cache). */
export const revalidate = 1800;

export async function GET() {
  const videos = (await videosDoCanal())
    .filter((v) => v.published)
    .sort((a, b) => b.published.localeCompare(a.published))
    .slice(0, 10)
    .map(({ id, title, published, short }) => ({ id, title, published, short }));
  return NextResponse.json({ canal: CANAL.url, videos }, { headers: { "cache-control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400" } });
}
