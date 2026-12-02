"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Product } from "@community/shared";
import { getFeed } from "@/lib/api";
import { ProductCard } from "./ProductCard";
import { useAccount } from "./Account";

/** Termos para quem ainda não pesquisou nada (populares na comunidade). */
export const POPULARES = [
  "iPhone", "Nintendo Switch", "AirPods", "ténis Nike", "casaco The North Face", "PlayStation 5",
  "MacBook", "Apple Watch", "ténis Adidas", "hoodie Stüssy", "relógio Casio", "mala Coach",
  "câmara Fujifilm", "iPad", "ténis New Balance", "casaco Moncler", "óculos Ray-Ban", "Lego"
];
const MAX_TERMOS = 4; // termos misturados de cada vez
const PAGINAS_POR_RONDA = 4; // páginas de cada termo antes de trocar para os termos seguintes

/**
 * Escolhe os termos: as últimas pesquisas DA CONTA (vêm do servidor, por isso são as mesmas no
 * telemóvel e no PC); completa com populares. Sem conta, mostra só os populares.
 */
function escolherTermos(daConta: string[] | null): { termos: string[]; pessoal: boolean } {
  const meus = (daConta || []).slice(0, MAX_TERMOS);
  if (meus.length === 0) return { termos: POPULARES.slice(0, MAX_TERMOS), pessoal: false };
  const vistos = new Set(meus.map((t) => t.toLowerCase()));
  // com 1–3 pesquisas, junta populares para a lista não ficar curta nem repetitiva
  const extra = POPULARES.filter((p) => !vistos.has(p.toLowerCase())).slice(0, Math.max(0, 3 - meus.length));
  return { termos: [...meus, ...extra], pessoal: true };
}

/** Intercala as listas (1.º de cada termo, depois 2.º de cada…) e tira repetidos. */
function intercalar(listas: Product[][], vistos: Set<string>): Product[] {
  const out: Product[] = [];
  const max = Math.max(0, ...listas.map((l) => l.length));
  for (let i = 0; i < max; i++) {
    for (const l of listas) {
      const p = l[i];
      if (!p) continue;
      const k = `${p.marketplace}-${p.id}`;
      if (vistos.has(k)) continue;
      vistos.add(k);
      out.push(p);
    }
  }
  return out;
}

/**
 * "Para ti": produtos do Xianyu na página inicial antes de qualquer pesquisa.
 * Baseia-se no histórico guardado neste browser, por isso muda sozinho à medida que a pessoa pesquisa.
 */
export function ForYouFeed({
  rate,
  passes,
  onPick,
  fallback
}: {
  rate: number | null;
  passes: (p: Product) => boolean;
  onPick: (q: string) => void;
  fallback: React.ReactNode;
}) {
  const [termos, setTermos] = useState<string[] | null>(null);
  // scroll infinito: quando os termos atuais se esgotam, passa para os seguintes desta fila
  const fila = useRef<string[]>([]);
  const ronda = useRef<{ termos: string[]; pagina: number }>({ termos: [], pagina: 0 });
  const [pessoal, setPessoal] = useState(false);
  const [lista, setLista] = useState<Product[]>([]);
  const [pagina, setPagina] = useState(0);
  const [aCarregar, setACarregar] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const [fim, setFim] = useState(false);
  const vistos = useRef(new Set<string>());
  const sentinel = useRef<HTMLDivElement>(null);

  const { ready, user, recent } = useAccount();
  useEffect(() => {
    if (!ready || termos) return; // espera por saber se há conta; escolhe uma vez
    const t = escolherTermos(user ? recent : null);
    const vistosT = new Set(t.termos.map((x) => x.toLowerCase()));
    fila.current = POPULARES.filter((p) => !vistosT.has(p.toLowerCase()));
    ronda.current = { termos: t.termos, pagina: 0 };
    setTermos(t.termos);
    setPessoal(t.pessoal);
  }, [ready, user, recent, termos]);

  const carregar = useCallback(
    async (n: number) => {
      if (!termos || aCarregar) return;
      setACarregar(true);
      try {
        let novos: Product[] = [];
        // tenta a ronda atual; se já não der nada novo, passa para os termos seguintes da fila
        for (let tentativa = 0; tentativa < 3 && novos.length === 0; tentativa++) {
          const r = ronda.current;
          if (r.pagina >= PAGINAS_POR_RONDA) {
            if (fila.current.length === 0) break;
            ronda.current = { termos: fila.current.splice(0, MAX_TERMOS), pagina: 0 };
            continue;
          }
          const pg = r.pagina + 1;
          const res = await Promise.all(r.termos.map((q) => getFeed(q, pg)));
          const ok = res.filter((x) => x.ok && x.items);
          if (n === 1 && pg === 1 && ok.length === 0) setFalhou(true);
          novos = intercalar(ok.map((x) => (x.items || []).map((it) => ({ ...it, marketplace: "xianyu" as const }))), vistos.current);
          // página sem nada novo: esgota esta ronda
          ronda.current = { termos: r.termos, pagina: novos.length === 0 ? PAGINAS_POR_RONDA : pg };
        }
        setLista((prev) => [...prev, ...novos]);
        setPagina(n);
        if (novos.length === 0) setFim(true);
      } finally {
        setACarregar(false);
      }
    },
    [termos, aCarregar]
  );

  useEffect(() => {
    if (termos && pagina === 0) carregar(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [termos]);

  const carregarRef = useRef(carregar);
  carregarRef.current = carregar;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || fim || aCarregar || pagina === 0 || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && carregarRef.current(pagina + 1), { rootMargin: "0px 0px 600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [fim, aCarregar, pagina, lista.length]);

  const visiveis = useMemo(() => lista.filter(passes), [lista, passes]);

  if (falhou) return <>{fallback}</>;

  return (
    <section aria-labelledby="para-ti">
      <div className="mb-3">
        <h2 id="para-ti" className="font-display text-lg font-extrabold uppercase text-ink">
          {pessoal ? "Para ti" : "Populares no Xianyu"}
        </h2>
        {termos && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-faint">
            <span>{pessoal ? "Com base nas tuas pesquisas:" : "Pesquisa algo e esta lista passa a seguir os teus gostos."}</span>
            {termos.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onPick(t)}
                className="rounded-full border border-line bg-surface2 px-2.5 py-1 font-semibold text-muted transition-colors hover:border-royal hover:text-ink"
              >
                {t}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* a lista cresce com a página (scroll infinito como no Xianyu), sem caixa própria */}
      <div>
      {lista.length === 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5" aria-hidden>
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="card overflow-hidden">
              <div className="skeleton aspect-square" />
              <div className="space-y-2 p-3.5"><div className="skeleton h-4 w-full rounded" /><div className="skeleton h-4 w-2/3 rounded" /></div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
            {visiveis.map((p) => (
              <ProductCard key={`${p.marketplace}-${p.id}`} product={p} rate={rate} />
            ))}
          </div>
          {visiveis.length === 0 && <p className="card p-6 text-center text-sm text-muted">Nenhum destes produtos passa os filtros escolhidos.</p>}
        </>
      )}
      <div ref={sentinel} className="flex h-14 items-center justify-center text-xs text-faint">
        {aCarregar && pagina > 0 ? "A carregar mais produtos…" : fim && lista.length > 0 ? "Chegaste ao fim. Pesquisa para ver mais." : ""}
      </div>
      </div>
    </section>
  );
}
