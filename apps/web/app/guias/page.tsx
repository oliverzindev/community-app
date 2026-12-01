import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@community/shared";
import { IconBook, IconCart, IconSearch, IconDiscord } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Guias e tutoriais" };

const guides = [
  { icon: <IconSearch size={18} />, t: "Como pesquisar bem", d: "Usa palavras simples em português. A plataforma traduz para chinês. Para marcas, escreve o nome em inglês." },
  { icon: <IconCart size={18} />, t: "Comprar na HipoBuy", d: "Copia o link do produto, cola no Custom Order / Fill and Buy da HipoBuy e confirma a encomenda.", href: "/como-comprar" },
  { icon: <IconBook size={18} />, t: "Preços e taxas", d: "O preço em euros usa o câmbio da HipoBuy, o mesmo que vês lá. Não inclui portes internacionais nem a taxa de serviço do agente." },
  { icon: <IconDiscord size={18} />, t: "Ajuda da comunidade", d: "Dúvidas, QC e novidades no Discord da comunidade.", href: BRAND.links.discord }
];

export default function GuiasPage() {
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
    </div>
  );
}
