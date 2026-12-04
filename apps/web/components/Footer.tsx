import Link from "next/link";
import { BRAND } from "@community/shared";
import { Logo } from "./Logo";
import { LEGAL_COMPLETO, TITULAR } from "@/lib/legal";
import { IconDiscord } from "./icons";

const COLS = [
  { h: "Plataforma", links: [["/sobre", "Sobre e transparência"], ["/", "Como funciona"], ["/guias", "Guias e tutoriais"]] },
  { h: "Compras", links: [["/como-comprar", "Comprar na HipoBuy"], ["/como-comprar", "Taxas e envios"], ["/guias", "Dicas de compra"]] },
  { h: "Comunidade", links: [[BRAND.links.discord, "Discord da comunidade"], ["/suporte", "FAQ"]] },
  { h: "Legal", links: [["/termos", "Termos de utilização"], ["/privacidade", "Política de privacidade"], ["/cookies", "Política de cookies"], ...(LEGAL_COMPLETO ? [["/termos#info-legal", "Informação legal"]] : []), ["https://www.livroreclamacoes.pt", "Livro de Reclamações"]] }
];

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-20 border-t border-line/70 bg-[linear-gradient(180deg,rgba(18,19,22,.4),rgba(5,5,6,.95))]">
      <div className="container-app grid gap-10 py-12 md:grid-cols-6">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted">A tua plataforma de compras internacionais da comunidade.</p>
          {TITULAR.email && (
            <p className="mt-2 text-sm text-muted">
              Contacto: <a href={`mailto:${TITULAR.email}`} className="text-brand-300 hover:text-white">{TITULAR.email}</a>
            </p>
          )}
          <a href={BRAND.links.discord} target="_blank" rel="noopener noreferrer" className="btn btn-ghost mt-4"><IconDiscord size={16} /> Entrar na comunidade</a>
        </div>
        {COLS.map((c) => (
          <div key={c.h}>
            <h4 className="text-sm font-semibold text-ink">{c.h}</h4>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {c.links.map(([href, label], i) => (
                <li key={i}>
                  {href.startsWith("http")
                    ? <a href={href} target="_blank" rel="noopener noreferrer" className="hover:text-white">{label}</a>
                    : <Link href={href} className="hover:text-white">{label}</Link>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line/60">
        <div className="container-app flex flex-col items-center justify-between gap-2 py-5 text-xs text-faint sm:flex-row">
          <span>© {year} Community Rep. Todos os direitos reservados.</span>
          <span>Preços aproximados. A compra é feita através da HipoBuy.</span>
        </div>
      </div>
    </footer>
  );
}
