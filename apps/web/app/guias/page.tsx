import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@community/shared";
import { IconBook, IconCart, IconDiscord } from "@/components/icons";
import { YouTubeVideos } from "@/components/YouTubeVideos";
import { CANAL, videosDoCanal } from "@/lib/server/youtube";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Guias e tutoriais" };

const guides = [
  { icon: <IconCart size={18} />, t: "Comprar na HipoBuy", d: "Copia o link do produto, cola no Custom Order / Fill and Buy da HipoBuy e confirma a encomenda.", href: "/como-comprar" },
  { icon: <IconDiscord size={18} />, t: "Ajuda da comunidade", d: "Dúvidas, QC e novidades no Discord da comunidade.", href: BRAND.links.discord }
];

// a lista de vídeos é lida do YouTube uma vez por dia
export const revalidate = 86400;

export default async function GuiasPage() {
  const videos = await videosDoCanal();
  return (
    <div className="container-app max-w-4xl py-12">
      <PageHeader title="Guias e tutoriais" icon={<IconBook size={20} />} description="Tudo o que precisas para comprar nos marketplaces chineses sem complicações." />
      <div className="grid gap-4 sm:grid-cols-2">
        {guides.map((g) => (
          <div key={g.t} className="card flex flex-col p-6">
            <div className="grid h-11 w-11 place-items-center rounded-xl border border-brand-400/20 bg-gradient-to-b from-brand-500/20 to-transparent text-brand-300">{g.icon}</div>
            <h3 className="mt-3 font-semibold text-ink">{g.t}</h3>
            <p className="mt-1.5 flex-1 text-sm leading-6 text-muted">{g.d}</p>
            {g.href && (
              g.href.startsWith("http")
                ? <a href={g.href} target="_blank" rel="noopener noreferrer" className="btn btn-ghost mt-4 self-start text-sm">Abrir o Discord</a>
                : <Link href={g.href} className="btn btn-ghost mt-4 self-start text-sm">Ler o guia</Link>
            )}
          </div>
        ))}
      </div>

      <section aria-labelledby="videos-t" className="mt-12">
        <h2 id="videos-t" className="font-display text-xl font-bold text-ink">Vídeos do canal</h2>
        <p className="mt-1.5 text-sm text-muted">Passo a passo em vídeo, do canal {CANAL.nome} no YouTube.</p>
        <div className="mt-5">
          <YouTubeVideos videos={videos} canalUrl={CANAL.url} />
        </div>
      </section>
    </div>
  );
}
