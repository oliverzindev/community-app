"use client";
import { lockScroll } from "@/lib/scroll-lock";
/*
 * Janela de detalhe do produto (especificações, fotos, descrição, vendedor),
 * aberta dentro do site ao clicar num cartão. Os dados vêm de /api/produto,
 * já traduzidos no servidor. Enquanto carrega, mostra o que o cartão já sabe.
 */
import { ProAiPanel } from "./ProAiPanel";
import { StoreDrawer, type StoreRequest } from "./StoreDrawer";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { formatCny, toEur, isHttps, xianyuItemUrl, type Product, type ProductDetail, type ProductDetailResponse } from "@community/shared";
import { getRate } from "@/lib/api";
import { productBadges, BADGE_TONE } from "@/lib/badges";
import { hipobuyUrl, productShareUrl } from "@/lib/hipobuy";
import { isFavorite, toggleFavorite } from "@/lib/favorites";
import { useToast } from "./Toast";
import { isPro, useAccount } from "./Account";
import { IconCart, IconChevron, IconClose, IconExternal, IconHeart, IconLink } from "./icons";

const Ctx = createContext<(p: Product) => void>(() => {});
export const useProductViewer = () => useContext(Ctx);
const StoreCtx = createContext<(r: StoreRequest) => void>(() => {});
/** Abre a loja do vendedor (Pro). */
export const useSellerStore = () => useContext(StoreCtx);

export function ProductViewerProvider({ children }: { children: ReactNode }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [rate, setRate] = useState<number | null>(null);
  const pushed = useRef(false);

  useEffect(() => {
    getRate().then((r) => setRate(r.rate));
  }, []);

  const { user, quota, gate } = useAccount();
  const [store, setStore] = useState<StoreRequest | null>(null);
  const open = useCallback((p: Product) => {
    // ver o detalhe exige conta
    if (!user) {
      gate("product");
      return;
    }
    setProduct(p);
    // o botão "voltar" do telemóvel fecha a janela em vez de sair da página
    if (!pushed.current) {
      window.history.pushState({ crViewer: true }, "", window.location.href);
      pushed.current = true;
    }
  }, [user, gate]);

  const close = useCallback(() => {
    setProduct(null);
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    }
  }, []);

  useEffect(() => {
    const onPop = () => {
      if (pushed.current) {
        pushed.current = false;
        setProduct(null);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const openStore = useCallback(
    (r: StoreRequest) => {
      if (!user) return gate("product");
      if (!isPro(quota)) return gate("pro-shops");
      // a loja abre por baixo da janela do produto: fecha-a para a loja ficar visível
      if (product) close();
      setStore(r);
    },
    [user, quota, gate, product, close]
  );
  const closeStore = useCallback(() => setStore(null), []);

  return (
    <Ctx.Provider value={open}>
      <StoreCtx.Provider value={openStore}>
        {children}
        <AnimatePresence>{store && <StoreDrawer key={store.userId || store.itemId} req={store} rate={rate} onClose={closeStore} />}</AnimatePresence>
        <AnimatePresence>{product && <ProductModal key={`${product.marketplace}-${product.id}`} product={product} rate={rate} onClose={close} />}</AnimatePresence>
      </StoreCtx.Provider>
    </Ctx.Provider>
  );
}

type State = { status: "loading" } | { status: "ok"; item: ProductDetail } | { status: "error"; error: string };

export type DetailState = State;

/**
 * Conteúdo do detalhe (galeria, preço, ações, especificações, descrição, vendedor).
 * Usado na janela por cima da pesquisa e na página partilhável /produto/[id].
 */
export function ProductDetailBody({
  product,
  rate,
  state,
  onRetry,
  insetForClose = false
}: {
  product: Product;
  rate: number | null;
  state: State;
  onRetry?: () => void;
  /** deixa espaço para o botão de fechar da janela */
  insetForClose?: boolean;
}) {
  const toast = useToast();
  const [img, setImg] = useState(0);
  const [showOriginal, setShowOriginal] = useState(false);
  const [fav, setFav] = useState(false);
  const supported = product.marketplace === "xianyu";

  useEffect(() => {
    const sync = () => setFav(isFavorite(product.id));
    sync();
    window.addEventListener("ca:favorites", sync);
    return () => window.removeEventListener("ca:favorites", sync);
  }, [product.id]);

  const item = state.status === "ok" ? state.item : null;
  const badges = productBadges(product);
  const images = (item?.images.length ? item.images : [product.image, ...(product.images || [])]).filter(isHttps);
  const uniqueImages = [...new Set(images)];
  const title = item?.titlePt || product.titlePt || item?.title || product.title;
  const [tituloAberto, setTituloAberto] = useState(false);
  const original = item?.title || product.title;
  const price = item?.priceCny ?? product.priceCny;
  const eur = toEur(price, rate);
  const buyUrl = hipobuyUrl(product.id, product.marketplace);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setImg((i) => Math.min(i + 1, uniqueImages.length - 1));
      if (e.key === "ArrowLeft") setImg((i) => Math.max(i - 1, 0));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [uniqueImages.length]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(productShareUrl(product));
      toast("Link do produto copiado ✓");
    } catch {
      toast("Não foi possível copiar.", "err");
    }
  }

  return (
          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
            {/* Galeria */}
            <div className="min-w-0 bg-navy/60 p-3 sm:p-4 md:sticky md:top-0 md:self-start">
              <div className="relative aspect-square overflow-hidden rounded-2xl bg-surface2">
                <AnimatePresence initial={false} mode="popLayout">
                  {uniqueImages[img] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <motion.img
                      key={uniqueImages[img]}
                      src={uniqueImages[img]}
                      alt={`${title}, foto ${img + 1} de ${uniqueImages.length}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="absolute inset-0 h-full w-full object-contain"
                    />
                  ) : (
                    <div className="grid h-full place-items-center text-4xl text-faint">🛍️</div>
                  )}
                </AnimatePresence>
                {uniqueImages.length > 1 && (
                  <>
                    <GalleryArrow dir="left" disabled={img === 0} onClick={() => setImg((i) => i - 1)} />
                    <GalleryArrow dir="right" disabled={img === uniqueImages.length - 1} onClick={() => setImg((i) => i + 1)} />
                    <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-navy/80 px-2.5 py-1 text-xs font-medium text-ink backdrop-blur">
                      {img + 1} / {uniqueImages.length}
                    </span>
                  </>
                )}
              </div>
              {uniqueImages.length > 1 && (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Fotos">
                  {uniqueImages.map((src, i) => (
                    <button
                      key={src}
                      type="button"
                      role="tab"
                      aria-selected={i === img}
                      aria-label={`Foto ${i + 1}`}
                      onClick={() => setImg(i)}
                      className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition-[border-color,opacity] ${
                        i === img ? "border-brand-400" : "border-transparent opacity-60 hover:opacity-100"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Informação */}
            <div className="flex min-w-0 flex-col gap-5 p-5 sm:p-7">
              <div className={insetForClose ? "pr-10" : ""}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip capitalize">{product.marketplace}</span>
                  {item && !item.available && <span className="chip border-rose-500/40 text-rose-300">Já vendido ou retirado</span>}
                  {item?.createdAt && <span className="text-xs text-faint">Publicado {timeAgo(item.createdAt)}</span>}
                </div>
                {/* título sempre curto (no Xianyu o título da pesquisa costuma ser a descrição inteira);
                    toca para ver tudo. Assim a janela não muda de tamanho quando chegam os detalhes. */}
                <h2
                  onClick={() => setTituloAberto((v) => !v)}
                  title={tituloAberto ? undefined : "Ver título completo"}
                  className={`mt-3 cursor-pointer font-display text-lg font-bold leading-snug tracking-tight text-white sm:text-xl ${tituloAberto ? "" : "line-clamp-2"}`}
                >
                  {title}
                </h2>
                {original && original !== title && (
                  <p className={`mt-1.5 text-sm text-faint ${tituloAberto ? "" : "line-clamp-1"}`} lang="zh">
                    {original}
                  </p>
                )}
              </div>

              <div>
                {price != null ? (
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="marker-circle font-display text-3xl font-black text-ink">{formatCny(price)}</span>
                    {eur && <span className="text-lg font-bold text-brand-300">≈ {eur}</span>}
                    {item?.originalPriceCny && item.originalPriceCny > (price || 0) && (
                      <span className="text-sm text-faint line-through">{formatCny(item.originalPriceCny)}</span>
                    )}
                  </div>
                ) : (
                  <span className="text-faint">Preço indisponível</span>
                )}
                <p className="mt-1 text-xs text-faint">
                  {item?.postageCny != null && (item.postageCny > 0 ? `Portes dentro da China: ${formatCny(item.postageCny)} · ` : "Portes dentro da China: grátis · ")}
                  Câmbio da HipoBuy. Não inclui o envio internacional nem a taxa de serviço.
                </p>
                {badges.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Selos do Xianyu">
                    {badges.map((bd) => (
                      <li key={bd.key} title={bd.title} className={`rounded-md px-2 py-1 text-xs font-semibold ${BADGE_TONE[bd.tone]}`}>
                        {bd.label}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex gap-2">
                <a href={buyUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary flex-1 py-3">
                  <IconCart size={17} /> Comprar na HipoBuy
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const now = toggleFavorite(product);
                    setFav(now);
                    toast(now ? "Guardado nos favoritos ★" : "Removido dos favoritos");
                  }}
                  aria-pressed={fav}
                  aria-label={fav ? "Remover dos favoritos" : "Guardar nos favoritos"}
                  className={`btn btn-ghost px-3.5 ${fav ? "text-rose-400" : ""}`}
                >
                  <IconHeart size={18} />
                </button>
                <button type="button" onClick={copyLink} aria-label="Copiar link" title="Copiar link" className="btn btn-ghost px-3.5">
                  <IconLink size={18} />
                </button>
              </div>

              {supported && <ProAiPanel productId={product.id} />}

              {state.status === "loading" && <DetailSkeleton />}

              {state.status === "error" && (
                <div className="rounded-2xl border border-line bg-navy/40 p-4 text-sm">
                  <p className="text-ink">{state.error}</p>
                  {supported && onRetry && (
                    <button type="button" onClick={onRetry} className="btn btn-ghost mt-3 text-sm">
                      Tentar de novo
                    </button>
                  )}
                </div>
              )}

              {item && (
                <>
                  {item.tags.length > 0 && (
                    <ul className="flex flex-wrap gap-2">
                      {item.tags.map((t) => (
                        <li key={t.text} className="chip border-brand-500/30 bg-brand-600/10 text-brand-200">{t.textPt || t.text}</li>
                      ))}
                    </ul>
                  )}

                  {item.specs.length > 0 && (
                    <section>
                      <h3 className="font-display text-base font-bold text-white">Especificações</h3>
                      <dl className="mt-3 divide-y divide-line/70 overflow-hidden rounded-2xl border border-line">
                        {item.specs.map((sp) => (
                          <div key={sp.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 bg-navy/30 px-4 py-2.5 text-sm">
                            <dt className="text-faint">{sp.labelPt || sp.label}</dt>
                            <dd className="font-medium text-ink">{sp.valuePt || sp.value}</dd>
                          </div>
                        ))}
                      </dl>
                      {item.specs.some((sp) => sp.auto) && (
                        <p className="mt-2 text-[11px] text-faint">O vendedor não preencheu tudo: parte destes dados foi tirada do título e da descrição. Confirma com o vendedor antes de comprar.</p>
                      )}
                    </section>
                  )}

                  {item.desc && (
                    <section>
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-display text-base font-bold text-white">Descrição do vendedor</h3>
                        {item.descPt && (
                          <button type="button" onClick={() => setShowOriginal((s) => !s)} className="text-xs font-semibold text-brand-300 hover:text-brand-200">
                            {showOriginal ? "Ver tradução" : "Ver original"}
                          </button>
                        )}
                      </div>
                      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted" lang={showOriginal || !item.descPt ? "zh" : "pt-PT"}>
                        {showOriginal || !item.descPt ? item.desc : item.descPt}
                      </p>
                      {item.descPt && !showOriginal && <p className="mt-2 text-[11px] text-faint">Tradução automática.</p>}
                    </section>
                  )}

                  {item.seller && <SellerCard seller={item.seller} location={item.location} />}

                  {(item.views != null || item.wants != null) && (
                    <p className="text-xs text-faint">
                      {[item.views != null && `${item.views} visualizações`, item.wants ? `${item.wants} interessados` : null].filter(Boolean).join(" · ")}
                    </p>
                  )}

                </>
              )}

              {/* sempre disponível, mesmo que o detalhe não carregue */}
              {(item?.url || product.url) && (
                <a href={xianyuItemUrl(item?.url || product.url)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 self-start text-xs font-medium text-faint hover:text-ink">
                  <IconExternal size={13} /> Abrir o anúncio original no {product.marketplace === "xianyu" ? "Xianyu" : "marketplace"}
                </a>
              )}
            </div>
          </div>
  );
}

function ProductModal({ product, rate, onClose }: { product: Product; rate: number | null; onClose: () => void }) {
  const reduce = useReducedMotion();
  const toast = useToast();
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const supported = product.marketplace === "xianyu";

  useEffect(() => {
    if (!supported) {
      setState({ status: "error", error: "O detalhe completo só está disponível para o Xianyu, por agora." });
      return;
    }
    const ac = new AbortController();
    setState({ status: "loading" });
    const base = `/api/produto?id=${encodeURIComponent(product.id)}&m=${product.marketplace}`;
    fetch(base, { signal: ac.signal })
      .then((r) => r.json() as Promise<ProductDetailResponse>)
      .then((d) => {
        setState(d.ok && d.item ? { status: "ok", item: d.item } : { status: "error", error: d.error || "Não foi possível carregar o detalhe." });
        // o anúncio já está à vista; a tradução chega a seguir e substitui o texto em chinês
        if (d.ok && d.pending)
          fetch(`${base}&full=1`, { signal: ac.signal })
            .then((r) => r.json() as Promise<ProductDetailResponse>)
            .then((f) => f.ok && f.item && setState({ status: "ok", item: f.item }))
            .catch(() => {});
      })
      .catch((e) => e.name !== "AbortError" && setState({ status: "error", error: "Sem ligação. Verifica a internet e tenta de novo." }));
    return () => ac.abort();
  }, [product.id, product.marketplace, supported, attempt]);

  const item = state.status === "ok" ? state.item : null;
  const title = item?.titlePt || product.titlePt || item?.title || product.title;

  // bloqueia o scroll da página e devolve o foco ao fechar
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const unlock = lockScroll();
    dialogRef.current?.focus();
    return () => {
      unlock();
      prev?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="absolute inset-0 bg-[#050506]/80 backdrop-blur-sm" onClick={onClose} aria-hidden />

      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.98 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="relative flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-[26px] border border-line bg-surface shadow-lift outline-none sm:max-h-[90vh] sm:rounded-[26px]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute right-3 top-3 z-20 grid h-10 w-10 place-items-center rounded-full border border-line bg-navy/85 text-ink backdrop-blur transition-colors hover:border-brand-500/60 hover:text-white"
        >
          <IconClose size={18} />
        </button>

        <div className="overflow-y-auto overscroll-contain">
          <ProductDetailBody product={product} rate={rate} state={state} onRetry={() => setAttempt((a) => a + 1)} insetForClose />
        </div>
      </motion.div>
    </motion.div>
  );
}

function GalleryArrow({ dir, disabled, onClick }: { dir: "left" | "right"; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === "left" ? "Foto anterior" : "Foto seguinte"}
      className={`absolute top-1/2 -translate-y-1/2 ${dir === "left" ? "left-2" : "right-2"} grid h-10 w-10 place-items-center rounded-full border border-line bg-navy/80 text-ink backdrop-blur transition-opacity hover:text-white disabled:opacity-0`}
    >
      <IconChevron size={18} dir={dir} />
    </button>
  );
}

function SellerCard({ seller, location }: { seller: NonNullable<ProductDetail["seller"]>; location?: string }) {
  const openStore = useSellerStore();
  const { quota } = useAccount();
  const years = seller.regDays ? Math.floor(seller.regDays / 365) : null;
  const stats = [
    seller.soldCount != null && { v: seller.soldCount.toLocaleString("pt-PT"), l: "vendas" },
    seller.replyRate && { v: seller.replyRate, l: "responde em 24 h" },
    years != null && { v: years >= 1 ? `${years} ${years === 1 ? "ano" : "anos"}` : `${seller.regDays} dias`, l: "na plataforma" }
  ].filter(Boolean) as { v: string; l: string }[];

  return (
    <section className="rounded-2xl border border-line bg-navy/30 p-4">
      <h3 className="sr-only">Vendedor</h3>
      <div className="flex items-center gap-3">
        {isHttps(seller.avatar) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={seller.avatar} alt="" className="h-11 w-11 rounded-full border border-line object-cover" />
        ) : (
          <span className="grid h-11 w-11 place-items-center rounded-full bg-surface2 text-brand-300">{seller.nick[0]}</span>
        )}
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-semibold text-ink">
            <span className="truncate">{seller.nick}</span>
            {seller.verified && <span className="chip px-2 py-0.5 text-[10px] text-brand-200">Identidade verificada</span>}
          </p>
          <p className="truncate text-xs text-faint">
            {[location, seller.creditLevel && `Crédito ${seller.creditLevel}${seller.creditText ? ` (${seller.creditText})` : ""}`, seller.replyTime && `responde em ~${seller.replyTime}`]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>
      {stats.length > 0 && (
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          {stats.map((s) => (
            <div key={s.l} className="rounded-xl bg-surface2/60 px-2 py-2.5">
              <dt className="sr-only">{s.l}</dt>
              <dd className="font-display text-base font-bold text-white">{s.v}</dd>
              <dd className="text-[11px] text-faint">{s.l}</dd>
            </div>
          ))}
        </dl>
      )}
      {seller.userId && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openStore({ userId: seller.userId, nick: seller.nick, avatar: seller.avatar })}
            className="btn btn-primary flex-1 px-3 py-2 text-sm"
          >
            Ver loja do vendedor{isPro(quota) ? "" : " · Pro"}
          </button>
          <a
            href={`https://www.goofish.com/personal?userId=${seller.userId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost px-3 py-2 text-sm"
          >
            Abrir no Xianyu
          </a>
        </div>
      )}
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-label="A carregar o detalhe">
      <div className="flex gap-2"><div className="skeleton h-7 w-28 rounded-full" /><div className="skeleton h-7 w-24 rounded-full" /></div>
      <div className="skeleton h-40 w-full rounded-2xl" />
      <div className="space-y-2"><div className="skeleton h-4 w-full rounded" /><div className="skeleton h-4 w-11/12 rounded" /><div className="skeleton h-4 w-2/3 rounded" /></div>
      <div className="skeleton h-24 w-full rounded-2xl" />
    </div>
  );
}

function timeAgo(ms: number): string {
  const d = Math.max(0, Math.floor((Date.now() - ms) / 86400000));
  if (d === 0) return "hoje";
  if (d === 1) return "ontem";
  if (d < 30) return `há ${d} dias`;
  const m = Math.floor(d / 30);
  if (m < 12) return `há ${m} ${m === 1 ? "mês" : "meses"}`;
  const y = Math.floor(m / 12);
  return `há ${y} ${y === 1 ? "ano" : "anos"}`;
}
