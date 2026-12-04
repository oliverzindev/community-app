import "server-only";

/**
 * Vídeos do canal do sócio (YouTube @poncidonioo), lidos da lista pública do canal (RSS).
 * Sem chave nem custo; o Next guarda a resposta 1 dia, por isso vídeos novos aparecem sozinhos.
 */
export const CANAL = {
  nome: "poncidonioo",
  url: "https://www.youtube.com/@poncidonioo",
  id: "UCnp_PqOYyXSCCT5eiGp_52w"
};

export interface YtVideo {
  id: string;
  title: string;
  views: number;
  published: string;
  short: boolean;
}

// se o YouTube não responder, mostra pelo menos estes (os dois vídeos longos do canal)
const FIXOS: YtVideo[] = [
  { id: "00kbzuX3CmU", title: "COMO IMPORTAR DA CHINA PARA PORTUGAL USANDO A HIPOBUY! 🇵🇹", views: 14176, published: "2026-08-11", short: false },
  { id: "ylOySSiTifg", title: "COMO USAR A YUPOO EM PORTUGAL! 🇵🇹 (Passo a Passo Definitivo)", views: 1261, published: "2026-11-03", short: false }
];

const desfaz = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

export async function videosDoCanal(): Promise<YtVideo[]> {
  let lidos: YtVideo[] = [];
  try {
    const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CANAL.id}`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(6000) });
    const xml = await r.text();
    lidos = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)]
      .map(([, e]) => ({
        id: e.match(/<yt:videoId>([\w-]{11})</)?.[1] || "",
        title: desfaz(e.match(/<title>([\s\S]*?)<\/title>/)?.[1] || ""),
        views: Number(e.match(/views="(\d+)"/)?.[1] || 0),
        published: (e.match(/<published>(\d{4}-\d{2}-\d{2})/)?.[1] || ""),
        short: /\/shorts\//.test(e.match(/rel="alternate" href="([^"]+)"/)?.[1] || "")
      }))
      .filter((v) => v.id && v.title);
  } catch {
    /* sem YouTube: ficam os fixos */
  }
  // junta os fixos que já saíram da lista (o RSS só traz os 15 mais recentes)
  const ids = new Set(lidos.map((v) => v.id));
  return [...lidos, ...FIXOS.filter((v) => !ids.has(v.id))];
}
