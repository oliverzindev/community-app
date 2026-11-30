import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
export const metadata: Metadata = { title: "Política de privacidade" };

export default function PrivacidadePage() {
  return (
    <div className="container-app max-w-3xl py-12">
      <PageHeader title="Política de privacidade" description="Rascunho — a rever antes da publicação pública." />
      <div className="card space-y-6 p-6 text-muted sm:p-8">
        <section><h2 className="font-semibold text-ink">Dados que tratamos</h2><p className="mt-1.5 text-sm">Com conta: email e preferências. Favoritos e histórico de pesquisas ficam associados à tua conta (ou no teu dispositivo, se não tiveres conta). Não guardamos cookies nem credenciais dos marketplaces.</p></section>
        <section><h2 className="font-semibold text-ink">Serviços externos</h2><p className="mt-1.5 text-sm">Para pesquisar, enviamos apenas o termo de pesquisa a fornecedores de dados e de tradução. As fotos são carregadas dos CDN dos marketplaces. A compra é feita na HipoBuy, sujeita à política deles.</p></section>
        <section><h2 className="font-semibold text-ink">RGPD</h2><p className="mt-1.5 text-sm">Podes pedir acesso, correção ou eliminação dos teus dados. Alojamento em região da UE.</p></section>
        <section><h2 className="font-semibold text-ink">Contacto</h2><p className="mt-1.5 text-sm">Através do Discord da comunidade.</p></section>
      </div>
    </div>
  );
}
