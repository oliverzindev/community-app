import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { IconPlans } from "@/components/icons";
import { PlansView } from "@/components/PlansView";

export const metadata: Metadata = {
  title: "Planos",
  description: "Grátis com 10 pesquisas por dia, ou Pro com 100 pesquisas por mês por 19,90 €."
};

export default function PlanosPage() {
  return (
    <div className="container-app max-w-4xl py-12">
      <PageHeader
        title="Planos"
        icon={<IconPlans size={22} />}
        description="Ver o site e o feed é livre. Para pesquisar no Xianyu (por texto ou por foto) precisas de conta."
      />
      <PlansView />
    </div>
  );
}
