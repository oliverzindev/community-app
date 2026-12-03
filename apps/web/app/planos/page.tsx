import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { IconPlans } from "@/components/icons";
import { PlansView } from "@/components/PlansView";

export const metadata: Metadata = {
  title: "Planos",
  description: "Grátis com 6 pesquisas por semana, ou Pro com 10 pesquisas por dia, pesquisa por foto e IA por 19,90 €/mês."
};

export default function PlanosPage() {
  return (
    <div className="container-app max-w-4xl py-12">
      <PageHeader
        title="Planos"
        icon={<IconPlans size={22} />}
        description="A conta é grátis e entras num clique com o Google ou o Discord. O Pro é para quem compra com frequência."
      />
      <PlansView />
    </div>
  );
}
