"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BRAND, cnyToEur, type MarketplaceId, type Product, type SortKey } from "@community/shared";
import { searchProducts, getRate } from "@/lib/api";
import { pushHistory } from "@/lib/history";
import { compressImage, identifyPhoto } from "@/lib/photo";
import { ProductCard } from "./ProductCard";
import { MarketplaceTabs } from "./MarketplaceTabs";
import { Filters, emptyFilters, matchesConditions, type FilterState } from "./Filters";
import { ForYouFeed } from "./ForYouFeed";
import { BestShops, isGoodShop } from "./BestShops";
import { QuotaNote, isPro, useAccount } from "./Account";
import { POPULAR, norm, suggest } from "@/lib/search-suggestions";
import { useSellerStore } from "./ProductViewer";
import { useToast } from "./Toast";
import { IconSearch, IconCamera, IconDiscord, IconClose, IconClock } from "./icons";

const SORTS: { v: SortKey; label: string }[] = [
  { v: "relevance", label: "Relevância" },
  { v: "newest", label: "Mais recentes" },
  { v: "price_asc", label: "Preço: mais baixo" },
  { v: "price_desc", label: "Preço: mais alto" }
];

export function SearchExperience({ showSearchBar = true }: { showSearchBar?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const toast = useToast();
  const reduce = useReducedMotion();

  const [q, setQ] = useState(params.get("q") || "");
  const [market, setMarket] = useState<MarketplaceId | "all">(((params.get("m") as MarketplaceId) || "xianyu") as MarketplaceId);
  const [sort, setSort] = useState<SortKey>("relevance");
  const [raw, setRaw] = useState<Product[] | null>(null);
  // loja escolhida em "Melhores lojas" (filtra os resultados por esse vendedor)
  const [shop, setShop] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState("");
  const [rate, setRate] = useState<number | null>(null);
  const [filters, setFilters] = useState<FilterState>(emptyFilters());
  const [applied, setApplied] = useState<FilterState>(emptyFilters());
  // paginação: cada página do site junta API_POR_PAGINA páginas da API (10 produtos cada)
  const [apiPage, setApiPage] = useState(1); // última página da API já carregada
  const [bounds, setBounds] = useState<number[]>([0]); // índice em `raw` onde começa cada página do site
  const [cur, setCur] = useState(1); // página do site a ver
  const [more, setMore] = useState(false);
  const [filling, setFilling] = useState(false); // a completar a 1.ª página (páginas 2–3 da API)
  const [loadingMore, setLoadingMore] = useState(false);
  // última pesquisa feita; zh/sig = pesquisa em chinês da 1.ª página, reutilizada nas seguintes
  const lastSearch = useRef<{ q: string; mk: MarketplaceId; s: SortKey; zh?: string; sig?: string }>({ q: "", mk: "xianyu" as MarketplaceId, s: "relevance" });
  const abortRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const { ready: accountReady, user, quota, gate, setQuota, recent } = useAccount();
  const [sugOpen, setSugOpen] = useState(false);
  const [sugIdx, setSugIdx] = useState(-1);
  const pro = isPro(quota);
  const openStore = useSellerStore();
  const proRef = useRef(pro);
  proRef.current = pro;

  // leva a página até à zona dos produtos (no telemóvel os filtros ficam por cima)
  const scrollToResults = useCallback(() => {
    requestAnimationFrame(() =>
      resultsRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
    );
  }, [reduce]);
  const [photo, setPhoto] = useState<{ preview: string; label?: string; queryZh?: string; status: "reading" | "done" } | null>(null);

  useEffect(() => {
    getRate().then((r) => setRate(r.rate));
  }, []);

  const run = useCallback(
    async (query: string, m: MarketplaceId | "all", s: SortKey, apiQuery?: string) => {
      // query = o que se mostra/guarda; apiQuery = termos enviados (ex.: chinês vindo da foto)
      if (query.trim().length < 2) return;
      // pesquisar exige conta: mostra a janela de conta/planos em vez de pesquisar
      if (!user) {
        gate(apiQuery ? "photo" : "search");
        return;
      }
      const sent = (apiQuery || query).trim();
      const mk: MarketplaceId = m === "all" ? "xianyu" : m;
      // t = termos realmente enviados (ex.: chinês vindo da foto), para a página de pesquisa os reutilizar
      const t = apiQuery && apiQuery !== query ? `&t=${encodeURIComponent(apiQuery)}` : "";
      const url = `/pesquisa?q=${encodeURIComponent(query)}&m=${mk}${t}`;
      // Fora de /pesquisa (ex.: início) só navega: a página de pesquisa faz a pesquisa
      // uma única vez (antes eram duas, e cada uma gasta créditos do fornecedor).
      if (pathname !== "/pesquisa") {
        router.push(url, { scroll: false });
        return;
      }
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      setLoading(true);
      setFilling(false);
      setError(null);
      setShop(null);
      pushHistory(query.trim(), mk);
      router.replace(url, { scroll: false });
      try {
        const res = await searchProducts({ q: sent, marketplace: mk, sort: s, kind: apiQuery ? "photo" : "text" }, ac.signal);
        if (res.quota) setQuota(res.quota);
        if (!res.ok) {
          if (res.code === "AUTH_REQUIRED") gate("search");
          if (res.code === "LIMIT") gate("limit");
          if (res.code === "PRO_REQUIRED") gate(apiQuery ? "pro-photo" : "pro-pages");
          setError(res.error || "Erro na pesquisa.");
          setRaw([]);
        } else {
          const first = (res.items || []).map((it) => ({ ...it, marketplace: mk }));
          lastSearch.current = { q: sent, mk, s, zh: res.query, sig: res.qSig };
          const temMais = res.hasMore ?? first.length >= 10;
          // mostra já os primeiros 10 produtos; o resto da 1.ª página chega por trás
          setRaw(first);
          setBounds([0]);
          setCur(1);
          setApiPage(1);
          setMore(false);
          setLoading(false);
          if (temMais) {
            setFilling(true);
            // completa a 1.ª página do site com as páginas 2..API_POR_PAGINA da API (não gastam pesquisas)
            const resto = await fetchBlock({ ...lastSearch.current }, 2, API_POR_PAGINA - 1, ac.signal);
            if (ac.signal.aborted) return;
            setRaw((prev) => dedupe(prev || first, resto.items));
            setApiPage(resto.last);
            // se uma página falhou (rede, limite), deixa tentar de novo em vez de dar a pesquisa por acabada
            setMore(resto.full || !!resto.error);
            setFilling(false);
          }
          setMeta(`${res.cached ? "cache" : res.tookMs ? `${(res.tookMs / 1000).toFixed(1)}s` : ""}${res.provider ? ` · ${res.provider}` : ""}`);
        }
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          setError("Não foi possível pesquisar.");
          setRaw([]);
        }
      } finally {
        if (!ac.signal.aborted) {
          setLoading(false);
          setFilling(false);
        }
      }
    },
    [router, pathname, user, gate, setQuota]
  );

  // vai para a página n do site; se for a seguinte à última carregada, vai buscar mais um bloco
  const goToPage = useCallback(
    async (n: number) => {
      if (loadingMore || n < 1) return;
      if (!proRef.current && n > FREE_PAGES) {
        gate("pro-pages");
        return;
      }
      const done = () => requestAnimationFrame(() => {
        scrollBoxRef.current?.scrollTo({ top: 0 });
        resultsRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      });
      if (n <= bounds.length) {
        setCur(n);
        done();
        return;
      }
      if (n !== bounds.length + 1 || !more) return;
      const ls = { ...lastSearch.current };
      const { q: lq, mk, s } = ls;
      if (!lq) return;
      // Pro: a página seguinte já foi pedida em segundo plano → aparece logo
      const key = `${lq}|${mk}|${s}|${apiPage + 1}`;
      const pre = prefetch.current?.key === key ? prefetch.current.promise : null;
      prefetch.current = null;
      setLoadingMore(true);
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }));
      try {
        const blk = await (pre ?? fetchBlock(ls, apiPage + 1, API_POR_PAGINA));
        if (blk.error) toast(blk.error, "err");
        const prev = raw || [];
        const add = dedupe(prev, blk.items).slice(prev.length);
        if (add.length === 0) {
          // sem produtos novos: só acaba de vez se não houve erro
          if (!blk.error) setMore(false);
          return;
        }
        setRaw([...prev, ...add]);
        setBounds((b) => [...b, prev.length]);
        setApiPage(blk.last);
        setMore(blk.full || !!blk.error);
        setCur(n);
        done();
      } catch {
        /* ignora */
      } finally {
        setLoadingMore(false);
      }
    },
    [loadingMore, bounds, more, apiPage, raw, toast, reduce, gate]
  );

  // Pro: pede a página seguinte em segundo plano, para a troca de página ser instantânea
  const prefetch = useRef<{ key: string; promise: ReturnType<typeof fetchBlock> } | null>(null);
  useEffect(() => {
    if (!pro || !more || loading || filling || loadingMore || !raw) return;
    const ls = { ...lastSearch.current };
    const { q: lq, mk, s } = ls;
    if (!lq) return;
    const key = `${lq}|${mk}|${s}|${apiPage + 1}`;
    if (prefetch.current?.key === key) return;
    const promise = fetchBlock(ls, apiPage + 1, API_POR_PAGINA);
    promise.catch(() => {
      if (prefetch.current?.key === key) prefetch.current = null;
    });
    prefetch.current = { key, promise };
  }, [pro, more, loading, filling, loadingMore, raw, apiPage]);


  // pesquisa vinda do endereço (?q=): espera até se saber se há sessão, e corre uma vez
  const ranFromUrl = useRef(false);
  useEffect(() => {
    if (!accountReady || ranFromUrl.current) return;
    ranFromUrl.current = true;
    const iq = params.get("q");
    if (iq) {
      setQ(iq);
      run(iq, ((params.get("m") as MarketplaceId) || "xianyu"), "relevance", params.get("t") || undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountReady]);

  useEffect(() => {
    // vindo de uma pesquisa feita noutra página (ex.: início): repõe a foto e desce até aos produtos
    try {
      const saved = sessionStorage.getItem("cr-photo");
      if (saved) {
        sessionStorage.removeItem("cr-photo");
        setPhoto({ ...JSON.parse(saved), status: "done" });
      }
      if (sessionStorage.getItem("cr-scroll")) {
        sessionStorage.removeItem("cr-scroll");
        setTimeout(scrollToResults, 50);
      }
    } catch {
      /* armazenamento indisponível: segue sem isto */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // contagem por marketplace (dados reais)
  const counts = useMemo(() => {
    const c: Partial<Record<MarketplaceId, number>> = {};
    (raw || []).forEach((p) => (c[p.marketplace] = (c[p.marketplace] || 0) + 1));
    return c;
  }, [raw]);

  // filtros (preço em euros e estado), usados nos resultados e no feed "Para ti"
  const passes = useCallback(
    (p: Product) => {
      const min = parseFloat(applied.priceMin.replace(",", ".")) || null;
      const max = parseFloat(applied.priceMax.replace(",", ".")) || null;
      if (min != null || max != null) {
        if (p.priceCny == null || !rate) return false;
        const eur = cnyToEur(p.priceCny, rate);
        if (min != null && eur < min) return false;
        if (max != null && eur > max) return false;
      }
      if (pro && applied.lojas.melhores && !isGoodShop(p)) return false;
      if (pro && applied.lojas.confiavel && !p.trustedSeller) return false;
      return matchesConditions(p, applied.conditions);
    },
    [applied, rate, pro]
  );

  // aplica filtros client-side sobre os resultados reais
  const items = useMemo(() => (raw ? raw.filter((p) => passes(p) && (!shop || !pro || p.sellerName === shop)) : null), [raw, passes, shop, pro]);

  const scrollBoxRef = useRef<HTMLDivElement>(null);
  const totalPaginas = bounds.length;
  // produtos da página atual (os filtros aplicam-se só a esta página)
  const pageItems = useMemo(() => {
    if (!items || !raw) return items;
    const ini = bounds[cur - 1] ?? 0;
    const fim = bounds[cur] ?? raw.length;
    const dentro = new Set(raw.slice(ini, fim).map((p) => `${p.marketplace}-${p.id}`));
    return items.filter((p) => dentro.has(`${p.marketplace}-${p.id}`));
  }, [items, raw, bounds, cur]);
  const naPagina = raw ? (bounds[cur] ?? raw.length) - (bounds[cur - 1] ?? 0) : 0;

  // Na página /pesquisa desce já; noutras páginas (ex.: início) a pesquisa abre /pesquisa,
  // por isso deixa o pedido guardado para a nova página descer (e repor a foto).
  function afterSearchStarted(photoInfo?: { preview: string; label?: string; queryZh?: string }) {
    if (pathname === "/pesquisa") return scrollToResults();
    try {
      sessionStorage.setItem("cr-scroll", "1");
      if (photoInfo) sessionStorage.setItem("cr-photo", JSON.stringify(photoInfo));
    } catch {
      /* sem armazenamento: a nova página abre no topo */
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSugOpen(false);
    if (q.trim().length < 2) return;
    setPhoto(null);
    (document.activeElement as HTMLElement | null)?.blur?.(); // fecha o teclado do telemóvel
    run(q, market, sort);
    afterSearchStarted();
  }

  function pickSuggestion(t: string) {
    setQ(t);
    setSugOpen(false);
    setSugIdx(-1);
    setPhoto(null);
    (document.activeElement as HTMLElement | null)?.blur?.();
    run(t, market, sort);
    afterSearchStarted();
  }

  const typed = q.trim();
  const sugList = typed ? suggest(typed, recent) : [];
  const recentList = recent.slice(0, 5);
  const showSug = sugOpen && (typed ? sugList.length > 0 : true);

  function onSearchKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!showSug || !typed || !sugList.length) {
      if (e.key === "Escape") setSugOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSugIdx((i) => (i + 1) % sugList.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSugIdx((i) => (i <= 0 ? sugList.length - 1 : i - 1));
    } else if (e.key === "Enter" && sugIdx >= 0) {
      e.preventDefault();
      pickSuggestion(sugList[sugIdx]);
    } else if (e.key === "Escape") setSugOpen(false);
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    if (!user) return gate("photo");
    if (!pro) return gate("pro-photo");
    let img: Awaited<ReturnType<typeof compressImage>>;
    try {
      img = await compressImage(file);
    } catch {
      toast("Não consegui abrir esta imagem. Usa uma foto JPG ou PNG.", "err");
      return;
    }
    setPhoto({ preview: img.previewUrl, status: "reading" });
    const r = await identifyPhoto(img.base64, img.mime);
    if (!r.ok || !r.queryZh) {
      setPhoto(null);
      if ((r as { code?: string }).code === "AUTH_REQUIRED") return gate("photo");
      if ((r as { code?: string }).code === "PRO_REQUIRED") return gate("pro-photo");
      toast(r.error || "Não foi possível reconhecer a foto.", "err");
      return;
    }
    setPhoto({ preview: img.previewUrl, label: r.labelPt, queryZh: r.queryZh, status: "done" });
    const label = r.labelPt || r.queryZh;
    setQ(label);
    run(label, market, sort, r.queryZh);
    afterSearchStarted({ preview: img.previewUrl, label: r.labelPt, queryZh: r.queryZh });
  }

  return (
    <div>
      {showSearchBar && (
        <div className="relative z-20">
        <form onSubmit={submit} role="search" className="search-panel card flex items-center gap-1.5 p-2 shadow-glow sm:gap-2 sm:p-2.5">
          <span className="hidden pl-2 text-brand-300 sm:block"><IconSearch size={20} /></span>
          <input
            aria-label="Pesquisar produto"
            enterKeyHint="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSugOpen(true);
              setSugIdx(-1);
            }}
            onFocus={() => setSugOpen(true)}
            onBlur={() => setSugOpen(false)}
            onKeyDown={onSearchKey}
            role="combobox"
            aria-expanded={showSug}
            aria-controls="sugestoes-pesquisa"
            aria-autocomplete="list"
            aria-activedescendant={sugIdx >= 0 ? `sug-${sugIdx}` : undefined}
            autoComplete="off"
            placeholder="Pesquisar produto…"
            className="min-w-0 flex-1 bg-transparent px-2 py-2 text-ink outline-none placeholder:text-faint sm:px-1"
            maxLength={100}
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              onPhoto(e.target.files?.[0]);
              e.target.value = ""; // permite escolher a mesma foto outra vez
            }}
          />
          <button
            type="button"
            onClick={() => (!user ? gate("photo") : !pro ? gate("pro-photo") : fileRef.current?.click())}
            disabled={photo?.status === "reading"}
            aria-label="Pesquisar por foto"
            title="Pesquisar por foto"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-brand-300 transition-colors hover:bg-surface2/60 hover:text-white disabled:opacity-60"
          >
            {photo?.status === "reading" ? <Spinner /> : <IconCamera size={19} />}
          </button>
          <button className="btn btn-primary shrink-0 px-4 sm:px-6" type="submit" disabled={loading}>
            {loading ? <Spinner /> : null}
            {loading ? "A pesquisar" : "Pesquisar"}
          </button>
        </form>
        {showSug && (
          <SuggestionBox
            typed={typed}
            list={sugList}
            recent={recentList}
            active={sugIdx}
            onPick={pickSuggestion}
          />
        )}
        </div>
      )}
      {showSearchBar && (
        <QuotaNote className="mt-2 px-1" />
      )}

      <AnimatePresence>
        {photo && (
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="card mt-3 flex items-center gap-3 p-2.5 pr-3"
            aria-live="polite"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.preview} alt="Foto enviada" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
            <div className="min-w-0 flex-1 text-sm">
              {photo.status === "reading" ? (
                <p className="text-ink">A reconhecer o produto na foto…</p>
              ) : (
                <>
                  <p className="truncate text-ink">
                    Pesquisa pela foto: <span className="font-semibold">{photo.label}</span>
                  </p>
                  <p className="truncate text-xs text-faint" lang="zh">Termos no Xianyu: {photo.queryZh}</p>
                </>
              )}
            </div>
            {photo.status === "done" && (
              <button type="button" onClick={() => setPhoto(null)} aria-label="Fechar" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-faint hover:bg-surface2/60 hover:text-white">
                <IconClose size={15} />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-5 flex flex-col gap-5 lg:flex-row">
        {/* Filtros */}
        <div className="lg:w-60 lg:shrink-0">
          <Filters value={filters} counts={counts} onChange={setFilters} onApply={() => setApplied(filters)} shopsLocked={!!user && !pro} onLocked={() => gate("pro-shops")} />
          <div className="mt-4 hidden space-y-4 xl:block">
            <SidePanel />
          </div>
        </div>

        {/* Centro */}
        {/* no PC a coluna do centro estica até à altura da coluna dos filtros e a caixa dos produtos ocupa o resto */}
        <div className="min-w-0 flex-1 lg:flex lg:min-h-[680px] lg:flex-col">
          <MarketplaceTabs value={market} onChange={setMarket} />

          {/* com resultados, a caixa dos produtos acompanha a altura dos filtros; o feed (sem pesquisa) cresce com a página */}
          <div ref={resultsRef} className={`mt-4 scroll-mt-20 ${raw || loading ? "lg:flex lg:min-h-0 lg:flex-[1_1_0px] lg:flex-col" : ""}`}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="text-sm text-muted">
                {raw && raw.length > 0 && (
                  <>
                    <span className="font-semibold text-ink">Resultados{q ? ` para “${q}”` : ""}</span>
                    <span className="ml-2 text-xs text-faint">Página {cur}{more || totalPaginas > 1 ? ` de ${more ? `${totalPaginas}+` : totalPaginas}` : ""} · {naPagina} produtos{meta ? ` · ${meta}` : ""}</span>
                  </>
                )}
              </div>
              <label className="flex items-center gap-2 text-sm text-muted">
                <span className="hidden sm:inline">Ordenar por:</span>
                <select
                  value={sort}
                  onChange={(e) => {
                    const s = e.target.value as SortKey;
                    setSort(s);
                    // repete a ÚLTIMA pesquisa feita (não o texto meio escrito na caixa)
                    const last = lastSearch.current.q || q;
                    if (raw && last) run(q.trim().length >= 2 ? q : last, market, s, last);
                  }}
                  className="input w-44 py-2 text-sm"
                >
                  {SORTS.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
                </select>
              </label>
            </div>

            {!loading && !error && raw && raw.length > 0 && <BestShops
                items={raw}
                selected={shop}
                onSelect={setShop}
                onOpen={(sh) => openStore({ itemId: sh.itemId, nick: sh.nick, avatar: sh.avatar, onFilter: () => setShop(sh.nick) })}
                locked={!pro}
                onLocked={() => gate("pro-shops")}
              />}
            {loading && <ResultsSkeleton />}
            <div aria-live="polite" className="sr-only">{loading ? "A pesquisar…" : raw ? `${items?.length ?? 0} resultados` : ""}</div>
            {!loading && error && (
              <div className="card p-8 text-center"><p className="text-ink">{error}</p><p className="mt-1 text-sm text-faint">Tenta de novo ou muda os termos.</p></div>
            )}
            {!loading && !loadingMore && !error && pageItems && pageItems.length === 0 && (
              <div className="card p-10 text-center text-muted">
                <p className="text-ink">{raw && raw.length ? "Nenhum resultado com estes filtros nesta página." : "Sem resultados."}</p>
                <p className="mt-1 text-sm text-faint">
                  {raw && raw.length
                    ? `Nenhum dos ${naPagina} produtos desta página corresponde. Ajusta os filtros ou vê a página seguinte.`
                    : "Experimenta outros termos."}
                </p>
              </div>
            )}
            {loadingMore && (
              <div className="lg:min-h-0 lg:flex-[1_1_0px] lg:overflow-hidden" aria-label={`A carregar a página ${totalPaginas + 1}`}>
                <ResultsSkeleton />
              </div>
            )}
            {!loading && !loadingMore && !error && pageItems && pageItems.length > 0 && (
              <div ref={scrollBoxRef} className="results-scroll lg:h-0 lg:flex-[1_1_0px] lg:overflow-y-auto lg:px-1 lg:pb-2 lg:pt-1">
                <div key={`pagina-${cur}`} className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
                  <AnimatePresence initial={!reduce}>
                    {pageItems.map((p, i) => (
                      <motion.div
                        key={`${p.marketplace}-${p.id}`}
                        className="h-full"
                        initial={reduce ? false : { opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.35, delay: reduce ? 0 : Math.min((i % 10) * 0.04, 0.32), ease: [0.22, 1, 0.36, 1] }}
                      >
                        <ProductCard product={p} rate={rate} />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
                {filling && cur === 1 ? (
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5" aria-label="A carregar mais produtos desta página">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="card overflow-hidden">
                        <div className="skeleton aspect-square" />
                        <div className="space-y-2 p-3.5"><div className="skeleton h-4 w-full rounded" /><div className="skeleton h-4 w-2/3 rounded" /></div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Pagination cur={cur} total={totalPaginas} more={more} loading={loadingMore} onGo={goToPage} lockAfter={pro ? undefined : FREE_PAGES} />
                )}
              </div>
            )}
            {!loading && !error && pageItems && pageItems.length === 0 && raw && raw.length > 0 && (
              <Pagination cur={cur} total={totalPaginas} more={more} loading={loadingMore} onGo={goToPage} lockAfter={pro ? undefined : FREE_PAGES} />
            )}
            {!loading && !error && !raw && (
              <ForYouFeed
                rate={rate}
                passes={passes}
                onPick={(t) => {
                  setQ(t);
                  setPhoto(null);
                  run(t, market, sort);
                  afterSearchStarted();
                }}
                fallback={
                  <div className="card p-10 text-center text-muted">
                    <p className="text-ink">Escreve o que procuras e carrega em Pesquisar.</p>
                    <p className="mt-1 text-sm text-faint">Prioridade ao Xianyu. Os outros marketplaces entram em breve.</p>
                  </div>
                }
              />
            )}
          </div>
        </div>

        {/* Direita (telemóvel e ecrãs médios; no PC fica debaixo dos filtros) */}
        <div className="space-y-4 lg:w-64 lg:shrink-0 xl:hidden">
          <SidePanel />
        </div>
      </div>
    </div>
  );
}

function Spinner() {
  return <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />;
}

function ResultsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="card overflow-hidden">
          <div className="skeleton aspect-square" />
          <div className="space-y-2 p-3.5"><div className="skeleton h-4 w-full rounded" /><div className="skeleton h-4 w-2/3 rounded" /><div className="skeleton h-6 w-1/2 rounded" /></div>
        </div>
      ))}
    </div>
  );
}

/** "Como funciona?" + convite para o Discord (coluna da direita, ou debaixo dos filtros no PC). */
function SidePanel() {
  return (
    <>
          <div className="card p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-ink">⚡ Como funciona?</h3>
            <ol className="mt-3 space-y-3">
              {[
                ["1", "Pesquisa o produto", "Encontra o que queres no Xianyu, em português."],
                ["2", "Clica em HipoBuy", "O link é copiado e abre o “Pedido Personalizado”."],
                ["3", "Preenche e encomenda", "Cola o link em “Link do produto”, escreve o nome e envia."]
              ].map(([n, t, d]) => (
                <li key={n} className="flex gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-brand-600/20 text-xs font-bold text-brand-300">{n}</span>
                  <span className="text-sm"><span className="font-semibold text-ink">{t}</span><br /><span className="text-xs text-faint">{d}</span></span>
                </li>
              ))}
            </ol>
          </div>
          <div className="card bg-gradient-to-br from-brand-600/15 to-surface/70 p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-ink"><IconDiscord size={16} /> Entra na nossa comunidade</h3>
            <p className="mt-1.5 text-xs text-muted">Suporte, novidades, ofertas e ajuda da comunidade.</p>
            <a href={BRAND.links.discord} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-block mt-3 w-full text-sm">
              <IconDiscord size={15} /> Entrar no Discord
            </a>
          </div>
    </>
  );
}

/** No plano Grátis vêem-se só as 2 primeiras páginas de cada pesquisa (o servidor também verifica). */
const FREE_PAGES = 2;

/** Cada página do site = 3 páginas da API (30 produtos; 6 linhas no PC, 15 no telemóvel). */
const API_POR_PAGINA = 3;

function dedupe(prev: Product[], add: Product[]): Product[] {
  const seen = new Set(prev.map((p) => `${p.marketplace}-${p.id}`));
  const out = [...prev];
  for (const p of add) {
    const k = `${p.marketplace}-${p.id}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
  }
  return out;
}

/**
 * Vai buscar `count` páginas seguidas da API a partir de `from` (páginas >1 não gastam pesquisas).
 * Os pedidos vão TODOS AO MESMO TEMPO: a espera é a de uma página, não a soma das três.
 */
async function fetchBlock(
  ls: { q: string; mk: MarketplaceId; s: SortKey; zh?: string; sig?: string },
  from: number,
  count: number,
  signal?: AbortSignal
) {
  const { q, mk, s } = ls;
  const pages = Array.from({ length: count }, (_, i) => from + i);
  const results = await Promise.all(
    pages.map((pg) =>
      searchProducts({ q, marketplace: mk, sort: s, page: pg, qZh: ls.zh, qSig: ls.sig }, signal).catch((e) => {
        if ((e as Error).name === "AbortError") throw e;
        return { ok: false, error: "Não foi possível carregar mais produtos." } as Awaited<ReturnType<typeof searchProducts>>;
      })
    )
  );
  const items: Product[] = [];
  let last = from - 1;
  let full = true;
  let error: string | undefined;
  for (let i = 0; i < results.length; i++) {
    const res = results[i];
    if (!res.ok) {
      error = res.error;
      full = false;
      break;
    }
    const got = (res.items || []).map((it) => ({ ...it, marketplace: mk }));
    items.push(...got);
    last = pages[i];
    // a página diz se há mais (o Xianyu mistura cartões que não são produtos, por isso < 10 não quer dizer fim)
    if (!(res.hasMore ?? got.length >= 10)) {
      full = false;
      break;
    }
  }
  return { items, last: Math.max(last, from - 1), full, error };
}

/** Páginas: ‹ 1 2 3 … › — a seguinte à última carregada vai buscar mais produtos. */
function Pagination({ cur, total, more, loading, onGo, lockAfter }: { cur: number; total: number; more: boolean; loading: boolean; onGo: (n: number) => void; lockAfter?: number }) {
  const ultima = more ? total + 1 : total;
  if (ultima <= 1) return null;
  // mostra no máximo 7 números à volta da página atual
  const nums: number[] = [];
  const ini = Math.max(1, Math.min(cur - 3, ultima - 6));
  for (let n = ini; n <= Math.min(ultima, ini + 6); n++) nums.push(n);
  const btn = "grid h-10 min-w-10 place-items-center rounded-xl border px-3 text-sm font-semibold transition-colors disabled:opacity-40";
  return (
    <nav aria-label="Páginas de resultados" className="mt-6 flex flex-wrap items-center justify-center gap-1.5">
      <button type="button" className={`${btn} border-line text-muted hover:border-royal hover:text-ink`} disabled={cur <= 1 || loading} onClick={() => onGo(cur - 1)} aria-label="Página anterior">
        ‹
      </button>
      {nums.map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onGo(n)}
          disabled={loading}
          aria-current={n === cur ? "page" : undefined}
          className={`${btn} ${n === cur ? "border-royal bg-royal text-white" : "border-line text-muted hover:border-royal hover:text-ink"}`}
        >
          {loading && n === total + 1 ? <Spinner /> : lockAfter && n > lockAfter ? <span className="flex items-center gap-1">{n}<span aria-label="Pro" className="text-[10px]">🔒</span></span> : n}
        </button>
      ))}
      <button type="button" className={`${btn} border-line text-muted hover:border-royal hover:text-ink`} disabled={cur >= ultima || loading} onClick={() => onGo(cur + 1)} aria-label="Página seguinte">
        {loading ? <Spinner /> : "›"}
      </button>
    </nav>
  );
}

/** Caixa de sugestões por baixo da barra. onMouseDown evita perder o foco antes do clique. */
function SuggestionBox({ typed, list, recent, active, onPick }: { typed: string; list: string[]; recent: string[]; active: number; onPick: (t: string) => void }) {
  const hold = (e: React.MouseEvent) => e.preventDefault();
  return (
    <div id="sugestoes-pesquisa" role="listbox" onMouseDown={hold} className="card absolute inset-x-0 top-full mt-2 overflow-hidden p-2 shadow-glow">
      {typed ? (
        list.map((t, i) => (
          <button
            key={t}
            id={`sug-${i}`}
            role="option"
            aria-selected={i === active}
            type="button"
            onClick={() => onPick(t)}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${i === active ? "bg-surface2 text-white" : "text-ink hover:bg-surface2/60"}`}
          >
            <span className="text-faint">{recent.includes(t) ? <IconClock size={15} /> : <IconSearch size={15} />}</span>
            <Highlight text={t} q={typed} />
          </button>
        ))
      ) : (
        <div className="space-y-3 p-1.5">
          {recent.length > 0 && (
            <div>
              <p className="px-1 text-xs font-semibold text-faint">Pesquisaste há pouco</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {recent.map((t) => (
                  <button key={t} type="button" onClick={() => onPick(t)} className="chip gap-1.5 hover:border-brand-400/50 hover:text-white">
                    <IconClock size={13} /> {t}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div>
            <p className="px-1 text-xs font-semibold text-faint">Experimenta</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {POPULAR.map((t) => (
                <button key={t} type="button" onClick={() => onPick(t)} className="chip hover:border-brand-400/50 hover:text-white">
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Põe a negrito a parte que a pessoa já escreveu. */
function Highlight({ text, q }: { text: string; q: string }) {
  const i = norm(text).indexOf(norm(q));
  if (i < 0) return <span>{text}</span>;
  return (
    <span>
      {text.slice(0, i)}
      <strong className="font-semibold text-white">{text.slice(i, i + q.length)}</strong>
      {text.slice(i + q.length)}
    </span>
  );
}
