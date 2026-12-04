import type { Metadata } from "next";
import { BRAND } from "@community/shared";
import { IconCart } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Como comprar na HipoBuy" };

const steps = [
  { t: "Pesquisa o produto", d: "Na Community Rep, escreve em português e encontra o artigo que queres." },
  { t: "Copia o link", d: "No cartão do produto, carrega em HipoBuy (copia o link original) ou em Copiar link." },
  { t: "Abre a HipoBuy", d: "Cria conta com o convite da comunidade (uma só vez) e cola o link no campo de encomenda." },
  { t: "Confirma e paga", d: "A HipoBuy compra ao vendedor, recebe no armazém, tira fotos (QC) e envia para ti." }
];

export default function ComoComprarPage() {
  return (
    <div className="container-app max-w-3xl py-12">
      <PageHeader
        title="Como comprar na HipoBuy"
        description="A HipoBuy é um agente de compras: compra por ti nos marketplaces chineses com a conta deles e envia para Portugal. Assim não precisas de conta chinesa."
      />
      <a href={BRAND.links.hipobuyInvite} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
        <IconCart size={16} /> Criar conta na HipoBuy
      </a>

      <ol className="mt-10 space-y-4">
        {steps.map((s, i) => (
          <li key={i} className="card relative flex gap-4 p-5">
            <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-b from-brand-500 to-brand-700 text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,.3),0_6px_14px_-4px_rgba(46,91,255,.7)]">{i + 1}</span>
            <div>
              <h3 className="font-semibold text-ink">{s.t}</h3>
              <p className="mt-1 text-sm text-muted">{s.d}</p>
            </div>
          </li>
        ))}
      </ol>

    </div>
  );
}
