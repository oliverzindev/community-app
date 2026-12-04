import type { Metadata } from "next";
import { BRAND } from "@community/shared";
import { IconDiscord } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { TITULAR } from "@/lib/legal";

export const metadata: Metadata = { title: "Sobre e transparência" };

export default function SobrePage() {
  return (
    <div className="container-app max-w-3xl py-12">
      <PageHeader title="A Community Rep" />
      <p className="text-pretty leading-7 text-muted">
        A Community Rep é uma plataforma independente, feita para a comunidade portuguesa e lusófona que compra em
        marketplaces chineses. Juntamos pesquisa em português, preços em euros e a compra pela HipoBuy num só sítio,
        de forma simples e segura.
      </p>
      <p className="mt-4 text-pretty leading-7 text-muted">
        Não contornamos logins, CAPTCHAs nem mecanismos de segurança dos marketplaces. Usamos fontes públicas
        autorizadas e o agente de compras HipoBuy. Quando uma fonte não estiver disponível, dizemo-lo com clareza.
      </p>
      <section id="transparencia" aria-labelledby="transp-t" className="mt-10 scroll-mt-24">
        <h2 id="transp-t" className="font-display text-xl font-bold text-ink">Para onde vai o dinheiro do Pro</h2>
        <p className="mt-2 text-pretty leading-7 text-muted">
          Cada pesquisa nova é feita na hora, na China, através de uma API que cobramos por consulta. Por isso as pesquisas
          que alguém já fez há pouco e o feed do início não custam nada, e as pesquisas novas têm limite em cada plano.
        </p>
        <p className="mt-4 font-semibold text-ink">De cada assinatura de 19,90 € por mês:</p>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-7 text-muted">
          <li>uma parte paga a API de pesquisa e tradução, que é o maior custo do site;</li>
          <li>cerca de 0,55 € fica com a Stripe, que processa o pagamento;</li>
          <li>outra parte paga o servidor, o domínio e a faturação, que servem toda a gente, incluindo quem usa o plano Grátis;</li>
          <li>o resto permite-nos manter e melhorar a Community Rep.</li>
        </ul>
        <p className="mt-4 text-pretty leading-7 text-muted">
          A HipoBuy é parceira oficial. Quando compras pelos nossos links, a HipoBuy pode atribuir-nos uma comissão, sem
          nenhum custo extra no preço do produto ou do envio.
        </p>
        {TITULAR.email && (
          <p className="mt-4 text-pretty leading-7 text-muted">
            Dúvidas, pedidos ou os dados de quem presta o serviço:{" "}
            <a href={`mailto:${TITULAR.email}`} className="font-semibold text-brand-300 underline-offset-2 hover:underline">{TITULAR.email}</a>.
          </p>
        )}
      </section>

      <div className="card mt-10 bg-gradient-to-br from-brand-600/15 to-surface/75 p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold text-ink">Comunidade no Discord</h2>
        <p className="mt-1.5 text-sm text-muted">Tutoriais, entreajuda, novidades e suporte. É onde a comunidade vive.</p>
        <a href={BRAND.links.discord} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-4">
          <IconDiscord size={16} /> Entrar na comunidade
        </a>
      </div>
    </div>
  );
}
