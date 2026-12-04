"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Product } from "@community/shared";
import { getFeed, getFeedDia } from "@/lib/api";
import { ProductCard } from "./ProductCard";
import { shuffledFeedTerms } from "@/lib/feed-terms";

const POR_VEZ = 20; // produtos do feed do dia mostrados de cada vez ao descer

const MAX_TERMOS = 4; // termos misturados de cada vez
const PAGINAS_POR_RONDA = 3; // páginas de cada termo antes de trocar para os termos seguintes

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
  // termos em PT que aparecem nos botões (o pedido ao servidor vai em chinês)
  const rotulos = useRef<Map<string, string>>(new Map());
  const [lista, setLista] = useState<Product[]>([]);
  const [pagina, setPagina] = useState(0);
  const [aCarregar, setACarregar] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const [fim, setFim] = useState(false);
  const vistos = useRef(new Set<string>());
  // feed do dia: chega de uma vez (em cache) e vai sendo mostrado aos poucos
  const doDia = useRef<Product[]>([]);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (termos) return; // escolhe uma vez por visita
    // recomendações aleatórias (não seguem as pesquisas: para encontrar algo concreto, pesquisa-se)
    const todos = shuffledFeedTerms();
    rotulos.current = new Map(todos);
    const primeiros = todos.slice(0, MAX_TERMOS).map(([zh]) => zh);
    fila.current = todos.slice(MAX_TERMOS).map(([zh]) => zh);
    ronda.current = { termos: primeiros, pagina: 0 };
    setTermos(primeiros);
  }, [termos]);

  const carregar = useCallback(
    async (n: number) => {
      if (!termos || aCarregar) return;
      setACarregar(true);
      try {
        let novos: Product[] = [];
        // 1.º: o feed do dia (rápido, igual para todos). Depois mostra-o aos poucos.
        if (n === 1) {
          const dia = await getFeedDia();
          if (dia.ok && dia.items.length) {
            for (const [zh, pt] of dia.terms) rotulos.current.set(zh, pt);
            const usados = new Set(dia.terms.map(([zh]) => zh));
            // o resto do feed (ao acabar o do dia) usa os outros termos
            fila.current = shuffledFeedTerms().map(([zh]) => zh).filter((zh) => !usados.has(zh));
            ronda.current = { termos: fila.current.splice(0, MAX_TERMOS), pagina: 0 };
            setTermos(dia.terms.slice(0, MAX_TERMOS).map(([zh]) => zh));
            doDia.current = dia.items
              .map((it) => ({ ...it, marketplace: "xianyu" as const }))
              .filter((p) => {
                const k = `${p.marketplace}-${p.id}`;
                if (vistos.current.has(k)) return false;
                vistos.current.add(k);
                return true;
              });
          }
        }
        if (doDia.current.length) {
          novos = doDia.current.splice(0, POR_VEZ);
          setLista((prev) => [...prev, ...novos]);
          setPagina(n);
          return;
        }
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
          Recomendados do Xianyu
        </h2>
        {termos && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-faint">
            <span>Achados variados. Procuras algo concreto? Pesquisa acima.</span>
            {termos.map((zh) => rotulos.current.get(zh) || zh).map((t) => (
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
