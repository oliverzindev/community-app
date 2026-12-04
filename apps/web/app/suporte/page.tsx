import type { Metadata } from "next";
import { BRAND } from "@community/shared";
import { IconDiscord } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Perguntas frequentes" };

export default function SuportePage() {
  return (
    <div className="container-app max-w-3xl py-12">
      <PageHeader
        title="Perguntas frequentes"
        description="Precisas de ajuda? O caminho mais rápido é o Discord da comunidade."
        actions={<a href={BRAND.links.discord} target="_blank" rel="noopener noreferrer" className="btn btn-primary"><IconDiscord size={16} /> Pedir ajuda no Discord</a>}
      />
      <h2 className="mb-4 font-display text-xl font-bold text-white">Perguntas frequentes</h2>
      <div className="space-y-3">
        {[
          { q: "Preciso de conta no Xianyu?", a: "Não. Pesquisas na Community Rep e compras pela HipoBuy, que usa a conta deles." },
          { q: "Os preços são exatos?", a: "O preço em euros usa o câmbio da HipoBuy. Não incluem portes nem a taxa do agente." },
          { q: "Porque é que alguns marketplaces dizem 'em breve'?", a: "Só ativamos cada marketplace quando há uma fonte pública ou API autorizada. Começámos pelo Xianyu." }
        ].map((f) => (
          <details key={f.q} className="card group p-5 open:border-brand-500/40">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
              {f.q}
              <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface2 text-brand-300 transition-transform duration-200 group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 text-sm leading-6 text-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
