import type { Metadata } from "next";
import { BRAND } from "@community/shared";
import { IconDiscord } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Sobre a comunidade" };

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
