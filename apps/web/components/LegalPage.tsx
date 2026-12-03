import type { ReactNode } from "react";
import { PageHeader } from "./PageHeader";
import { LEGAL_ATUALIZADO } from "@/lib/legal";

/** Moldura comum das páginas legais: título, data e secções numeradas (são cláusulas, a ordem conta). */
export function LegalPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="container-app max-w-3xl py-12">
      <PageHeader title={title} description={intro} />
      <p className="-mt-2 mb-5 text-xs text-faint">Última atualização: {LEGAL_ATUALIZADO}</p>
      <div className="card legal space-y-7 p-6 text-[15px] leading-relaxed text-muted sm:p-8">{children}</div>
    </div>
  );
}

export function Clausula({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`c${n}`}>
      <h2 id={`c${n}`} className="font-display text-base font-bold text-ink">
        {n}. {title}
      </h2>
      <div className="mt-2 space-y-2.5">{children}</div>
    </section>
  );
}
