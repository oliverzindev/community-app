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
import { Filters, emptyFilters, toFiltro, type FilterState } from "./Filters";
import { passaFiltro } from "@/lib/filtro";
import { ForYouFeed } from "./ForYouFeed";
import { BestShops } from "./BestShops";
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
  // páginas: cada página do site = API_POR_PAGINA páginas da API (10 produtos cada).
  // Dentro da página há scroll infinito: chegam 10, e os outros 10 ao descer.
  const [sitePage, setSitePage] = useState(1);
  const [half, setHalf] = useState(1); // quantas páginas da API já estão nesta página do site
  const [lastKnownPage, setLastKnownPage] = useState(1); // maior página do site que se sabe existir
  const [more, setMore] = useState(false); // a API tem mais produtos a seguir aos já carregados
  const [loadingMore, setLoadingMore] = useState(false);
  const [pageLoading, setPageLoading] = useState(false); // a trocar de página
  const [falhou, setFalhou] = useState(false); // o último bloco falhou: mostra "tentar de novo"
  // Com filtros, o servidor junta páginas do Xianyu até haver produtos que passem.
  // fCursor = próxima página da API a ver; fMore = ainda há páginas; fVazio = o último pedido não trouxe nada novo
  const [fMode, setFMode] = useState(false);
  const [fCursor, setFCursor] = useState(1);
  const [fMore, setFMore] = useState(false);
  const [fVazio, setFVazio] = useState(false);
  const [fLocked, setFLocked] = useState(false);
  const [fVistas, setFVistas] = useState(0); // páginas do Xianyu vistas com estes filtros
  const filtroEnviado = useRef<string>("null"); // filtros da resposta que está no ecrã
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
  const appliedRef = useRef<FilterState>(emptyFilters());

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

  /** Títulos que chegaram depois: troca o chinês pelo português sem mexer na ordem. */
  const preencherTitulos = useCallback(async (items: Product[], signal?: AbortSignal) => {
    const map = await titlesFor(items);
    if (signal?.aborted || !Object.keys(map).length) return;
    setRaw((prev) => (prev ? prev.map((it) => (!it.titlePt && map[it.title] ? { ...it, titlePt: map[it.title] } : it)) : prev));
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
      setError(null);
      setShop(null);
      pushHistory(query.trim(), mk);
      router.replace(url, { scroll: false });
      try {
        // só a 1.ª página da API (10 produtos): aparece mais depressa; os outros 10 chegam ao descer
        const filtro = toFiltro(appliedRef.current, proRef.current);
        const fKey = JSON.stringify(filtro);
        const res = await searchProducts({ q: sent, marketplace: mk, sort: s, kind: apiQuery ? "photo" : "text", page: 1, pages: 1, filtro }, ac.signal);
        if (res.quota) setQuota(res.quota);
        if (!res.ok) {
          if (res.code === "AUTH_REQUIRED") gate("search");
          if (res.code === "LIMIT") gate("limit");
          if (res.code === "PRO_REQUIRED") gate(apiQuery ? "pro-photo" : "pro-pages");
          setError(res.error || "Erro na pesquisa.");
          setRaw([]);
        } else {
          lastSearch.current = { q: sent, mk, s, zh: res.query, sig: res.qSig };
          filtroEnviado.current = fKey;
          mostrarPrimeira(res, mk, ac.signal);
        }
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          setError("Não foi possível pesquisar.");
          setRaw([]);
        }
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [router, pathname, user, gate, setQuota, preencherTitulos]
  );

  /** Mostra a 1.ª resposta de uma pesquisa (nova, com outros filtros ou com outra ordem). */
  function mostrarPrimeira(res: Awaited<ReturnType<typeof searchProducts>>, mk: MarketplaceId, signal?: AbortSignal) {
    const first = (res.items || []).map((it) => ({ ...it, marketplace: mk }));
    setRaw(first);
    setSitePage(1);
    setHalf(1);
    setLastKnownPage(1);
    setMore(res.hasMore ?? first.length >= 10);
    setFalhou(false);
    setFMode(!!res.filtrado);
    setFCursor((res.lastPage ?? 1) + 1);
    setFMore(!!res.hasMore);
    setFVazio(first.length === 0);
    setFLocked(false);
    setFVistas(res.scanned ?? 1);
    setLoading(false);
    if (res.pendingTitles) preencherTitulos(first, signal);
    setMeta(`${res.cached ? "cache" : res.tookMs ? `${(res.tookMs / 1000).toFixed(1)}s` : ""}${res.provider ? ` · ${res.provider}` : ""}`);
  }

  /**
   * Repete a última pesquisa com outros filtros ou outra ordem. Usa a mesma pesquisa em chinês
   * (assinada pelo servidor) e NÃO gasta uma pesquisa do plano.
   */
  const repetir = useCallback(
    async (s: SortKey) => {
      const ls = lastSearch.current;
      if (!ls.q) return;
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      const filtro = toFiltro(appliedRef.current, proRef.current);
      const fKey = JSON.stringify(filtro);
      setLoading(true);
      setError(null);
      setShop(null);
      try {
        const res = await searchProducts({ q: ls.q, marketplace: ls.mk, sort: s, page: 1, pages: 1, qZh: ls.zh, qSig: ls.sig, refiltro: true, filtro }, ac.signal);
        if (ac.signal.aborted) return;
        if (!res.ok) {
          if (res.code === "NEW_SEARCH") {
            // a pesquisa já tem mais de 3 h: faz uma nova (essa sim conta)
            setLoading(false);
            return run(ls.q, ls.mk, s);
          }
          if (res.code === "PRO_REQUIRED") gate("pro-pages");
          setError(res.error || "Erro na pesquisa.");
          setRaw([]);
        } else {
          lastSearch.current = { ...ls, s, zh: res.query || ls.zh, sig: res.qSig || ls.sig };
          filtroEnviado.current = fKey;
          mostrarPrimeira(res, ls.mk, ac.signal);
        }
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          setError("Não foi possível pesquisar.");
          setRaw([]);
        }
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gate, run]
  );

  const apiIndex = (pg: number, h: number) => (pg - 1) * API_POR_PAGINA + h; // página da API
  const paginaCompleta = half >= API_POR_PAGINA || !more;
  // Grátis: só a 1.ª página do site (o servidor também verifica)
  const bloqueado = !pro && more && paginaCompleta && sitePage >= FREE_SITE_PAGES;

  // Guarda pedidos feitos em segundo plano, para a próxima parte aparecer logo
  const prefetch = useRef<{ key: string; promise: ReturnType<typeof fetchBlock> } | null>(null);
  const pedir = useCallback((api: number) => {
    const ls = { ...lastSearch.current };
    const key = `${ls.q}|${ls.mk}|${ls.s}|${api}`;
    const pre = prefetch.current?.key === key ? prefetch.current.promise : null;
    prefetch.current = null;
    return pre ?? fetchBlock(ls, api, 1);
  }, []);

  // scroll infinito DENTRO da página: ao chegar ao fim junta a parte seguinte desta página
  const loadNext = useCallback(async () => {
    if (loadingMore || loading || pageLoading || !more || half >= API_POR_PAGINA || !lastSearch.current.q) return;
    setLoadingMore(true);
    try {
      const blk = await pedir(apiIndex(sitePage, half + 1));
      if (blk.error) {
        toast(blk.error, "err");
        setFalhou(true);
        return;
      }
      // junta à lista ATUAL (não à de quando o pedido começou), para não desfazer títulos já traduzidos
      const prev = raw || [];
      const add = dedupe(prev, blk.items).slice(prev.length);
      setFalhou(false);
      setRaw((cur) => dedupe(cur || [], add));
      if (blk.pendingTitles) preencherTitulos(add);
      setHalf((h) => h + 1);
      setMore(blk.full && blk.items.length > 0);
      if (blk.full && blk.items.length > 0) setLastKnownPage((n) => Math.max(n, sitePage + 1));
    } catch {
      setFalhou(true);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, loading, pageLoading, more, half, sitePage, raw, toast, preencherTitulos, pedir]);
  // com filtros: o servidor continua a partir da página seguinte à última que viu
  const loadNextFiltrado = useCallback(async () => {
    if (loadingMore || loading || !fMore || fLocked || !lastSearch.current.q) return;
    if (!pro && fCursor > FREE_SITE_PAGES * API_POR_PAGINA) {
      setFLocked(true);
      return;
    }
    setLoadingMore(true);
    try {
      const ls = { ...lastSearch.current };
      const filtro = toFiltro(appliedRef.current, proRef.current);
      const res = await searchProducts({ q: ls.q, marketplace: ls.mk, sort: ls.s, page: fCursor, pages: 1, qZh: ls.zh, qSig: ls.sig, filtro });
      if (!res.ok) {
        if (res.code === "PRO_REQUIRED") {
          setFLocked(true);
          return;
        }
        if (res.code === "NEW_SEARCH") {
          setFMore(false);
          toast(res.error || "Faz a pesquisa de novo para ver mais.", "err");
          return;
        }
        toast(res.error || "Não foi possível carregar mais produtos.", "err");
        setFalhou(true);
        return;
      }
      const novos = (res.items || []).map((it) => ({ ...it, marketplace: ls.mk }));
      const prev = raw || [];
      const add = dedupe(prev, novos).slice(prev.length);
      setFalhou(false);
      setRaw((cur) => dedupe(cur || [], add));
      if (res.pendingTitles) preencherTitulos(add);
      setFCursor((res.lastPage ?? fCursor) + 1);
      setFMore(!!res.hasMore);
      setFVazio(add.length === 0);
      setFVistas((n) => n + (res.scanned ?? 1));
    } catch {
      setFalhou(true);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, loading, fMore, fLocked, fCursor, pro, raw, toast, preencherTitulos]);

  const loadNextRef = useRef(loadNext);
  loadNextRef.current = fMode ? loadNextFiltrado : loadNext;
  // com filtros, desce sozinho enquanto vierem produtos; se um pedido não trouxer nada, espera um clique
  // Grátis: com filtros vê os primeiros 20 anúncios; depois disso é o convite do Pro
  const fBloq = fLocked || (fMode && fMore && !pro && fCursor > FREE_SITE_PAGES * API_POR_PAGINA);
  const scrollAtivo = fMode ? fMore && !fBloq && !fVazio : !paginaCompleta;
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !scrollAtivo || falhou || loadingMore || loading || pageLoading || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && loadNextRef.current(), { rootMargin: "0px 0px 900px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [scrollAtivo, falhou, loadingMore, loading, pageLoading, raw]);

  // pede em segundo plano a parte seguinte (e, no Pro, o início da página seguinte)
  useEffect(() => {
    if (fMode || !raw || loading || pageLoading || loadingMore || !more || !lastSearch.current.q) return;
    let api: number | null = null;
    if (half < API_POR_PAGINA) api = apiIndex(sitePage, half + 1);
    else if (pro) api = apiIndex(sitePage + 1, 1);
    if (api == null) return;
    const ls = { ...lastSearch.current };
    const key = `${ls.q}|${ls.mk}|${ls.s}|${api}`;
    if (prefetch.current?.key === key) return;
    const promise = fetchBlock(ls, api, 1);
    promise.catch(() => {
      if (prefetch.current?.key === key) prefetch.current = null;
    });
    prefetch.current = { key, promise };
  }, [fMode, raw, loading, pageLoading, loadingMore, more, half, sitePage, pro]);

  // trocar de página (a partir da 2.ª é do Pro)
  const goToPage = useCallback(
    async (pg: number) => {
      if (pg < 1 || pg === sitePage || pageLoading || !lastSearch.current.q) return;
      if (pg > FREE_SITE_PAGES && !proRef.current) return gate("pro-pages");
      setPageLoading(true);
      setFalhou(false);
      scrollToResults();
      try {
        const blk = await pedir(apiIndex(pg, 1));
        if (blk.error) {
          toast(blk.error, "err");
          return;
        }
        setRaw(blk.items);
        setSitePage(pg);
        setHalf(1);
        setMore(blk.full && blk.items.length > 0);
        if (blk.pendingTitles) preencherTitulos(blk.items);
      } catch {
        toast("Não foi possível abrir a página.", "err");
      } finally {
        setPageLoading(false);
      }
    },
    [sitePage, pageLoading, gate, pedir, toast, preencherTitulos, scrollToResults]
  );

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

  // filtros (preço em euros, estado e lojas), usados no feed "Para ti" e na pesquisa sem filtros no servidor
  const filtroAtual = useMemo(() => toFiltro(applied, pro), [applied, pro]);
  const passes = useCallback((p: Product) => !filtroAtual || passaFiltro(p, filtroAtual, rate, pro), [filtroAtual, rate, pro]);

  // os filtros aplicam-se sozinhos: caixas na hora, preço depois de parar de escrever
  useEffect(() => {
    const t = setTimeout(() => setApplied(filters), 350);
    return () => clearTimeout(t);
  }, [filters]);

  // filtros mudaram depois de uma pesquisa: pede ao servidor produtos que passem (sem gastar pesquisa)
  useEffect(() => {
    appliedRef.current = applied;
    if (!lastSearch.current.q || raw === null) return;
    if (JSON.stringify(filtroAtual) === filtroEnviado.current) return;
    repetir(lastSearch.current.s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtroAtual]);

  // aplica filtros client-side sobre os resultados reais
  // (com filtros, o servidor já mandou só os que passam: aqui só se aplica a loja escolhida)
  const items = useMemo(
    () => (raw ? raw.filter((p) => (fMode || passes(p)) && (!shop || !pro || p.sellerName === shop)) : null),
    [raw, passes, shop, pro, fMode]
  );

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
          <Filters value={filters} counts={counts} onChange={setFilters} onApply={() => {
            setFilters(emptyFilters());
            setApplied(emptyFilters());
          }} shopsLocked={!!user && !pro} onLocked={() => gate("pro-shops")} />
          <div className="mt-4 hidden space-y-4 xl:block">
            <SidePanel />
          </div>
        </div>

        {/* Centro */}
        <div className="min-w-0 flex-1">
          <MarketplaceTabs value={market} onChange={setMarket} />

          {/* os produtos crescem com a página, como no início (sem caixa com scroll própria) */}
          <div ref={resultsRef} className="mt-4 scroll-mt-20">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="text-sm text-muted">
                {raw && raw.length > 0 && (
                  <>
                    <span className="font-semibold text-ink">Resultados{q ? ` para “${q}”` : ""}</span>
                    <span className="ml-2 text-xs text-faint">{items?.length ?? 0} produtos{meta ? ` · ${meta}` : ""}</span>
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
                    // mudar a ordem não gasta uma pesquisa do plano
                    if (raw && lastSearch.current.q) repetir(s);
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
            {!loading && !error && fMode && items && items.length === 0 && !loadingMore && !scrollAtivo && (
              <div className="card p-10 text-center text-muted">
                <p className="text-ink">Ainda não há produtos com estes filtros.</p>
                <p className="mt-1 text-sm text-faint">
                  Vimos {fVistas} {fVistas === 1 ? "página" : "páginas"} do Xianyu ({fVistas * 10} anúncios).{" "}
                  {fBloq ? "Com o Pro procuramos nas páginas seguintes." : fMore ? "Podes procurar mais abaixo ou alargar o preço." : "Alarga o preço ou tira algum filtro."}
                </p>
              </div>
            )}
            {!fMode && !loading && !pageLoading && !error && items && items.length === 0 && !loadingMore && !(raw && raw.length && !paginaCompleta) && (
              <div className="card p-10 text-center text-muted">
                <p className="text-ink">{raw && raw.length ? "Nenhum produto desta página passa nos filtros." : "Sem resultados."}</p>
                <p className="mt-1 text-sm text-faint">{raw && raw.length ? (more ? "Ajusta os filtros ou vê a página seguinte." : "Ajusta os filtros para ver mais produtos.") : "Experimenta outros termos."}</p>
              </div>
            )}
            {pageLoading && <ResultsSkeleton />}
            {!loading && !pageLoading && !error && items && items.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
                {items.map((p, i) => (
                  <motion.div
                    key={`${p.marketplace}-${p.id}`}
                    className="h-full"
                    initial={reduce ? false : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: reduce ? 0 : Math.min((i % 10) * 0.04, 0.32), ease: [0.22, 1, 0.36, 1] }}
                  >
                    <ProductCard product={p} rate={rate} />
                  </motion.div>
                ))}
              </div>
            )}
            {fMode && !loading && !error && raw && (
              <FiltradoFooter
                loadingMore={loadingMore}
                more={fMore}
                locked={fBloq}
                vazio={fVazio}
                failed={falhou}
                vistas={fVistas}
                sentinelRef={sentinel}
                onMore={() => {
                  setFVazio(false);
                  setFalhou(false);
                  loadNextFiltrado();
                }}
                onPro={() => gate("pro-pages")}
              />
            )}
            {!fMode && !loading && !pageLoading && !error && raw && raw.length > 0 && (
              <ResultsFooter
                loadingMore={loadingMore}
                pageDone={paginaCompleta}
                more={more}
                locked={bloqueado}
                failed={falhou}
                sentinelRef={sentinel}
                page={sitePage}
                lastPage={Math.max(lastKnownPage, more ? sitePage + 1 : sitePage)}
                pro={pro}
                onPage={goToPage}
                onRetry={() => {
                  setFalhou(false);
                  loadNext();
                }}
                onPro={() => gate("pro-pages")}
              />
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
            <h3 className="flex items-center gap-2 text-sm font-bold text-ink">Como funciona?</h3>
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

/** No plano Grátis vê-se só a 1.ª página (20 produtos) de cada pesquisa (o servidor também verifica). */
const FREE_SITE_PAGES = 1;

/** Cada página do site = 2 páginas da API (20 produtos: 4 linhas no PC). */
const API_POR_PAGINA = 2;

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
  // um só pedido para o bloco todo: o servidor vai buscar as páginas em paralelo
  const res = await searchProducts({ q, marketplace: mk, sort: s, page: from, pages: count, qZh: ls.zh, qSig: ls.sig }, signal).catch((e) => {
    if ((e as Error).name === "AbortError") throw e;
    return { ok: false, error: "Não foi possível carregar mais produtos." } as Awaited<ReturnType<typeof searchProducts>>;
  });
  if (!res.ok) return { items: [] as Product[], last: from - 1, full: false, error: res.error, pendingTitles: false };
  const items: Product[] = (res.items || []).map((it) => ({ ...it, marketplace: mk }));
  return { items, last: res.lastPage ?? from + count - 1, full: res.hasMore ?? items.length >= 10, error: undefined as string | undefined, pendingTitles: !!res.pendingTitles };
}

/** Pede os títulos em português que ainda faltam (a tradução demorou mais do que a pesquisa). */
async function titlesFor(items: Product[]): Promise<Record<string, string>> {
  const titles = [...new Set(items.filter((i) => !i.titlePt).map((i) => i.title))];
  if (!titles.length) return {};
  try {
    const r = await fetch("/api/titulos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ titles }) });
    const j = await r.json();
    return (j?.map as Record<string, string>) || {};
  } catch {
    return {};
  }
}

/**
 * Fim da lista: dentro da página, scroll infinito (a parte seguinte chega ao descer);
 * no fim da página, os botões de página. A partir da 2.ª página é do Pro.
 */
function ResultsFooter(props: {
  loadingMore: boolean; pageDone: boolean; more: boolean; locked: boolean; failed: boolean;
  sentinelRef: React.RefObject<HTMLDivElement | null>; page: number; lastPage: number; pro: boolean;
  onPage: (p: number) => void; onRetry: () => void; onPro: () => void;
}) {
  const { loadingMore, pageDone, more, locked, failed, sentinelRef, page, lastPage, pro, onPage, onRetry, onPro } = props;
  if (loadingMore)
    return (
      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5" aria-label="A carregar mais produtos">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="card overflow-hidden">
            <div className="skeleton aspect-square" />
            <div className="space-y-2 p-3.5"><div className="skeleton h-4 w-full rounded" /><div className="skeleton h-4 w-2/3 rounded" /></div>
          </div>
        ))}
      </div>
    );
  if (!pageDone && failed)
    return (
      <div className="mt-5 flex justify-center">
        <button type="button" onClick={onRetry} className="btn btn-ghost text-sm">Não carregou. Tentar de novo</button>
      </div>
    );
  if (!pageDone) return <div ref={sentinelRef} className="flex h-14 items-center justify-center text-xs text-faint">A carregar mais…</div>;

  // páginas à volta da atual: 1 … 4 5 [6] 7
  const nums = Array.from(new Set([1, page - 2, page - 1, page, page + 1].filter((n) => n >= 1 && n <= lastPage))).sort((a, b) => a - b);
  return (
    <div className="mt-6 space-y-4">
      {locked && (
        <div className="card flex flex-col items-center gap-3 p-6 text-center">
          <p className="font-semibold text-ink">Há mais produtos nesta pesquisa</p>
          <p className="max-w-md text-sm text-muted">No plano Grátis vês a 1.ª página (20 produtos). Com o Pro passas às páginas seguintes, e cada uma já está carregada quando chegas lá.</p>
          <button type="button" onClick={onPro} className="btn btn-primary px-5 py-2.5">Ver a página 2 com o Pro</button>
        </div>
      )}
      {(page > 1 || more) && (
        <nav aria-label="Páginas de resultados" className="flex flex-wrap items-center justify-center gap-1.5">
          <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1} className="btn btn-ghost px-3 py-2 text-sm disabled:opacity-40">‹ Anterior</button>
          {nums.map((n, i) => (
            <span key={n} className="flex items-center gap-1.5">
              {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-faint">…</span>}
              <button
                type="button"
                onClick={() => onPage(n)}
                aria-current={n === page ? "page" : undefined}
                title={n > 1 && !pro ? "Página do plano Pro" : undefined}
                className={`btn min-w-[2.5rem] px-3 py-2 text-sm ${n === page ? "btn-primary" : "btn-ghost"}`}
              >
                {n}
              </button>
            </span>
          ))}
          <button type="button" onClick={() => (more ? onPage(page + 1) : undefined)} disabled={!more} className="btn btn-ghost px-3 py-2 text-sm disabled:opacity-40">
            Seguinte ›
          </button>
        </nav>
      )}
      {!more && <p className="py-2 text-center text-xs text-faint">Chegaste ao fim dos resultados.</p>}
    </div>
  );
}

/**
 * Fim da lista com filtros: desce sozinho enquanto vierem produtos. Se um pedido não trouxer
 * nenhum (filtros apertados), pede um clique antes de procurar mais, para não gastar à toa.
 */
function FiltradoFooter(props: {
  loadingMore: boolean; more: boolean; locked: boolean; vazio: boolean; failed: boolean; vistas: number;
  sentinelRef: React.RefObject<HTMLDivElement | null>; onMore: () => void; onPro: () => void;
}) {
  const { loadingMore, more, locked, vazio, failed, vistas, sentinelRef, onMore, onPro } = props;
  if (loadingMore)
    return (
      <div className="mt-4 space-y-3" aria-label="A procurar mais produtos com estes filtros">
        <p className="text-center text-xs text-faint">A procurar produtos com estes filtros…</p>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="card overflow-hidden">
              <div className="skeleton aspect-square" />
              <div className="space-y-2 p-3.5"><div className="skeleton h-4 w-full rounded" /><div className="skeleton h-4 w-2/3 rounded" /></div>
            </div>
          ))}
        </div>
      </div>
    );
  if (locked)
    return (
      <div className="card mt-6 flex flex-col items-center gap-3 p-6 text-center">
        <p className="font-semibold text-ink">Há mais anúncios nesta pesquisa</p>
        <p className="max-w-md text-sm text-muted">No plano Grátis os filtros procuram nos primeiros 20 anúncios. Com o Pro continuamos a procurar nas páginas seguintes até encontrar o que pediste.</p>
        <button type="button" onClick={onPro} className="btn btn-primary px-5 py-2.5">Procurar mais com o Pro</button>
      </div>
    );
  if (failed)
    return (
      <div className="mt-5 flex justify-center">
        <button type="button" onClick={onMore} className="btn btn-ghost text-sm">Não carregou. Tentar de novo</button>
      </div>
    );
  if (more && vazio)
    return (
      <div className="mt-5 flex flex-col items-center gap-2 text-center">
        <p className="text-xs text-faint">Já vimos {vistas} páginas do Xianyu com estes filtros.</p>
        <button type="button" onClick={onMore} className="btn btn-ghost text-sm">Procurar mais</button>
      </div>
    );
  if (more) return <div ref={sentinelRef} className="flex h-14 items-center justify-center text-xs text-faint">A carregar mais…</div>;
  return <p className="py-4 text-center text-xs text-faint">Chegaste ao fim dos resultados com estes filtros.</p>;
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
