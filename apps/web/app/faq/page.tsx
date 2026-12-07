import type { Metadata } from "next";
import { BRAND } from "@community/shared";
import { IconDiscord } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Perguntas frequentes" };

type Grupo = { titulo: string; nota?: string; itens: { q: string; a: string }[] };

const GRUPOS: Grupo[] = [
  {
    titulo: "Sobre a IA e o preço final",
    nota: "A IA do preço final chega em breve ao plano Pro.",
    itens: [
      { q: "Como funciona a estimativa da IA?", a: "Dizes se a compra vai com caixa ou sem caixa, a IA estima o peso e a categoria do produto e calcula uma base com as taxas do dia. É uma estimativa, não um valor final garantido, porque o frete e o câmbio mudam." },
      { q: "O valor que a IA mostra é o valor final que vou pagar?", a: "Não. É uma base estimada para te ajudar a decidir. O valor final é confirmado na HipoBuy antes de pagares." },
      { q: "Porque é que o preço muda de um dia para o outro?", a: "Porque depende do câmbio, do peso real, da caixa e das taxas da transportadora e da alfândega nesse dia." },
      { q: "A IA sabe o peso exato do produto?", a: "Não. Quando o vendedor não indica o peso, a IA faz uma estimativa pela categoria e pelo tamanho. Se o peso real for diferente, o frete final pode mudar." }
    ]
  },
  {
    titulo: "Sobre a compra",
    itens: [
      { q: "A Community Rep vende os produtos?", a: "Não. A Community Rep pesquisa e traduz. A compra e o pagamento são sempre na HipoBuy." },
      { q: "Preciso de conta para pesquisar?", a: "Sim, para pesquisar, abrir produtos e ir para a HipoBuy precisas de conta. É grátis, entras com Google, Discord ou e-mail." },
      { q: "Preciso de conta no Xianyu?", a: "Não. Pesquisas na Community Rep e compras pela HipoBuy, que usa a conta deles." },
      { q: "Como compro na HipoBuy?", a: "Pesquisas no site, abres o produto, copias o link original para a HipoBuy, verificas preço e quantidade e pagas lá. A HipoBuy compra ao vendedor, recebe no armazém, verifica e envia para Portugal." },
      { q: "E se o produto chegar errado ou danificado?", a: "A compra é na HipoBuy, por isso a reclamação e a devolução seguem as regras da HipoBuy. A comunidade ajuda-te com o passo a passo no Discord e no WhatsApp." }
    ]
  },
  {
    titulo: "Sobre portes, IVA e alfândega",
    itens: [
      { q: "Vou pagar IVA e alfândega?", a: "Na maioria das compras para Portugal, sim, pode haver IVA e taxas de desalfandegamento. O valor depende do produto, do valor e do peso. A IA dá-te uma base estimada, não uma promessa." },
      { q: "Quanto tempo demora a chegar?", a: "Depende do vendedor na China, do armazém da HipoBuy e da transportadora. A IA e o guia de compra mostram uma estimativa, o prazo final aparece na HipoBuy." }
    ]
  },
  {
    titulo: "Sobre planos e conta",
    itens: [
      { q: "O que muda do Grátis para o Pro?", a: "Grátis: 6 pesquisas por semana, por texto, só a 1.ª página de resultados. Pro 19,90 €/mês: 10 pesquisas por dia, pesquisa por foto, todas as páginas, loja completa do vendedor, filtro de vendedores confiáveis, IA do preço final até casa e análise de risco do anúncio e do vendedor (em breve)." },
      { q: "Posso cancelar o Pro quando quiser?", a: "Sim, cancelas em “A tua subscrição”. A renovação é mensal e és avisado 3 dias antes. Na primeira subscrição tens 14 dias para desistir." },
      { q: "Quantas pessoas já estão na comunidade?", a: "Quase 3 mil: 1.840 no Discord e cerca de 1.064 no WhatsApp." }
    ]
  }
];

export default function FaqPage() {
  return (
    <div className="container-app max-w-3xl py-12">
      <PageHeader
        title="Perguntas frequentes"
        description="Precisas de ajuda? O caminho mais rápido é o Discord da comunidade."
        actions={<a href={BRAND.links.discord} target="_blank" rel="noopener noreferrer" className="btn btn-primary"><IconDiscord size={16} /> Pedir ajuda no Discord</a>}
      />
      <div className="space-y-10">
        {GRUPOS.map((g) => (
          <section key={g.titulo}>
            <h2 className="mb-1 font-display text-xl font-bold text-white">{g.titulo}</h2>
            {g.nota && <p className="mb-3 text-sm text-brand-300">{g.nota}</p>}
            <div className={`space-y-3 ${g.nota ? "" : "mt-4"}`}>
              {g.itens.map((f) => (
                <details key={f.q} className="card group p-5 open:border-brand-500/40">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface2 text-brand-300 transition-transform duration-200 group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-sm leading-6 text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
