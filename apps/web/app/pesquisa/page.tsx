import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchExperience } from "@/components/SearchExperience";
import { PageHeader } from "@/components/PageHeader";
import { IconSearch } from "@/components/icons";

export const metadata: Metadata = { title: "Pesquisar" };

export default function PesquisaPage() {
  return (
    <div className="container-app container-wide py-10">
      <PageHeader title="Pesquisar" icon={<IconSearch size={20} />} description="Escreve em português. Traduzimos para chinês e mostramos o preço em euros." />
      <Suspense fallback={<div className="card p-10 text-center text-muted">A carregar…</div>}>
        <SearchExperience />
      </Suspense>
    </div>
  );
}
