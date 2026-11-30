"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "framer-motion";
import { formatCny, toEur, isHttps, type Product, type ProductDetail } from "@community/shared";
import { getProductDetail } from "@/lib/api";
import { hipobuyUrl } from "@/lib/hipobuy";
import { isFavorite, toggleFavorite } from "@/lib/favorites";
import { useToast } from "./Toast";
import { IconCart, IconClose, IconChevron, IconExternal, IconHeart, IconLink, IconShield } from "./icons";

const ease = [0.22, 1, 0.36, 1] as [number, number, number, number];
const nf = new Intl.NumberFormat("pt-PT");

/** Detalhe por anúncio, guardado na sessão: reabrir o mesmo produto é instantâneo e não gasta créditos. */
const sessionCache = new Map<string, ProductDetail>();

type Props = { product: Product; rate: number | null; onClose: () => void };

export function ProductModal({ product, rate, onClose }: Props) {
  const reduce = useReducedMotion();
  const toast = useToast();
  const [detail, setDetail] = useState<ProductDetail | null>(sessionCache.get(product.id) || null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!sessionCache.has(product.id));
  const [attempt, setAttempt] = useState(0);
  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState(1);
  const [showOriginal, setShowOriginal] = useState(false);
  const [descOpen, setDescOpen] = useState(false);
  const [fav, setFav] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const pushed = useRef(false);

  const canDetail = product.marketplace === "xianyu";

  // Carrega o detalhe (só Xianyu tem fonte de detalhe nesta fase)
  useEffect(() => {
    if (!canDetail || sessionCache.has(product.id)) {
      setLoading(false);
      return;
    }
    const ac = new AbortController();
    setLoading(true);
    setError(null);
    getProductDetail(product.id, ac.signal)
      .then((r) => {
        if (r.ok && r.item) {
          sessionCache.set(product.id, r.item);
          setDetail(r.item);
        } else setError(r.error || "Não foi possível abrir os detalhes.");
      })
      .catch((e) => {
        if ((e as Error).name !== "AbortError") setError("Não foi possível abrir os detalhes.");
      })
      .finally(() => setLoading(false));
    return () => ac.abort();
  }, [product.id, canDetail, attempt]);

  // Foco, scroll do fundo, Esc e botão "voltar" do telemóvel fecham a janela
  const close = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      history.back(); // o popstate chama onClose
    } else onClose();
  }, [onClose]);

  useEffect(() => {
    lastFocus.current = document.activeElement as HTMLElement;
    setFav(isFavorite(product.id));
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });

    history.pushState({ crModal: product.id }, "");
    pushed.current = true;
    const onPop = () => {
      pushed.current = false;
      onClose();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      document.body.style.overflow = prevOverflow;
      lastFocus.current?.focus?.({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const images = (detail?.images?.length ? detail.images : [product.image, ...(product.images || [])]).filter(
    (u, i, a) => isHttps(u) && a.indexOf(u) === i
  );
  const go = useCallback(
    (d: number) => {
      if (images.length < 2) return;
      setDir(d);
      setIdx((i) => (i + d + images.length) % images.length);
    },
    [images.length]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close, go]);

  const titlePt = detail?.titlePt || product.titlePt || product.title;
  const titleCn = detail?.title || product.title;
  const price = detail?.priceCny ?? product.priceCny;
  const eur = toEur(price, rate);
  const hipo = hipobuyUrl(product.marketplace, product.id);
  const listingUrl = detail?.url || product.url;
  const desc = showOriginal ? detail?.description : detail?.descriptionPt || detail?.description;
  const longDesc = (desc || "").length > 420;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(listingUrl);
      toast("Link copiado ✓");
    } catch {
      toast("Não foi possível copiar.", "err");
    }
  }

  const actions = (
    <>
      <a href={hipo} target="_blank" rel="noopener noreferrer" className="btn btn-primary flex-1 py-3">
        <IconCart size={17} /> Comprar na HipoBuy
      </a>
      <button
        onClick={() => {
          const now = toggleFavorite(product);
          setFav(now);
          toast(now ? "Guardado nos favoritos ★" : "Removido dos favoritos");
        }}
        aria-label={fav ? "Remover dos favoritos" : "Guardar nos favoritos"}
        aria-pressed={fav}
        className={`btn btn-ghost px-3.5 ${fav ? "text-rose-400" : ""}`}
      >
        <IconHeart size={17} />
      </button>
      <button onClick={copyLink} aria-label="Copiar link" className="btn btn-ghost px-3.5">
        <IconLink size={17} />
      </button>
    </>
  );

  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x < -60) go(1);
    else if (info.offset.x > 60) go(-1);
  }

  return createPortal(
    // o portal continua dentro da árvore React do cartão: sem isto, os cliques aqui "subiam" e reabriam a janela
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6" role="presentation" onClick={(e) => e.stopPropagation()}>
      <motion.div
        className="absolute inset-0 bg-[#020a18]/75 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={close}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pm-title"
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.98 }}
        transition={{ duration: 0.32, ease }}
        className="relative w-full max-w-5xl overflow-hidden rounded-t-3xl border border-line bg-surface shadow-lift sm:rounded-3xl"
      >
        <button
          ref={closeRef}
          onClick={close}
          aria-label="Fechar"
          className="absolute right-3 top-3 z-20 grid h-10 w-10 place-items-center rounded-full border border-line bg-navy/80 text-ink backdrop-blur transition-colors hover:border-brand-500/60 hover:text-white"
        >
          <IconClose size={18} />
        </button>

        <div className="max-h-[94dvh] overflow-y-auto overscroll-contain sm:max-h-[90dvh] md:grid md:grid-cols-[1.05fr_1fr] md:overflow-hidden">
        {/* Galeria */}
        <div className="relative bg-[#040f22] md:flex md:max-h-[90dvh] md:min-h-0 md:flex-col">
          <div className="relative aspect-square w-full overflow-hidden md:aspect-auto md:min-h-[420px] md:flex-1">
            {images.length > 0 ? (
              <AnimatePresence initial={false} custom={dir} mode="popLayout">
                <motion.img
                  key={images[idx]}
                  src={images[idx]}
                  alt={`${titlePt} — foto ${idx + 1} de ${images.length}`}
                  custom={dir}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, x: dir * 60 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir * -60 }}
                  transition={{ duration: 0.28, ease }}
                  drag={images.length > 1 ? "x" : false}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.25}
                  onDragEnd={onDragEnd}
                  className="absolute inset-0 h-full w-full cursor-grab select-none object-contain active:cursor-grabbing"
                  draggable={false}
                />
              </AnimatePresence>
            ) : (
              <div className="grid h-full place-items-center text-5xl text-faint">🛍️</div>
            )}
            {images.length > 1 && (
              <>
                <button onClick={() => go(-1)} aria-label="Foto anterior" className="absolute left-3 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-line bg-navy/75 text-ink backdrop-blur transition hover:bg-navy sm:grid">
                  <IconChevron dir="left" />
                </button>
                <button onClick={() => go(1)} aria-label="Foto seguinte" className="absolute right-3 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-line bg-navy/75 text-ink backdrop-blur transition hover:bg-navy sm:grid">
                  <IconChevron dir="right" />
                </button>
                <span className="absolute bottom-3 left-3 z-10 rounded-full bg-navy/80 px-2.5 py-1 text-xs font-medium text-ink backdrop-blur">
                  {idx + 1} / {images.length}
                </span>
              </>
            )}
          </div>
          {images.length > 1 && (
            <div className="hidden gap-2 overflow-x-auto p-3 md:flex" role="tablist" aria-label="Fotos">
              {images.map((u, i) => (
                <button
                  key={u}
                  role="tab"
                  aria-selected={i === idx}
                  aria-label={`Foto ${i + 1}`}
                  onClick={() => {
                    setDir(i > idx ? 1 : -1);
                    setIdx(i);
                  }}
                  className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 transition ${i === idx ? "border-brand-400" : "border-transparent opacity-60 hover:opacity-100"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Informação */}
        <div className="px-5 pb-28 pt-5 sm:px-7 md:max-h-[90dvh] md:overflow-y-auto md:overscroll-contain md:pb-7 md:pt-7">
          <div className="flex flex-wrap items-center gap-2 pr-12">
            <span className="chip capitalize">{product.marketplace}</span>
            {detail?.status && (
              <span className={`chip ${detail.status === "Disponível" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-rose-500/30 bg-rose-500/10 text-rose-300"}`}>
                {detail.status}
              </span>
            )}
          </div>

          <h2 id="pm-title" className="mt-3 font-display text-xl font-bold leading-snug tracking-tight text-white sm:text-2xl">
            {titlePt}
          </h2>
          {titleCn && titleCn !== titlePt && <p className="mt-1 text-xs text-faint">{titleCn}</p>}

          <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-3xl font-extrabold text-brand-300">
              {price != null ? formatCny(price) : "preço n/d"}
            </span>
            {eur && <span className="text-lg font-semibold text-brand-400">≈ {eur}</span>}
            {detail?.priceMaxCny && <span className="text-sm text-faint">até {formatCny(detail.priceMaxCny)} (várias opções)</span>}
          </div>
          {detail && detail.shippingCny != null && (
            <p className="mt-1 text-sm text-muted">
              {detail.shippingCny === 0 ? "Portes grátis dentro da China" : `+ ${formatCny(detail.shippingCny)} de portes dentro da China`}
            </p>
          )}

          {detail && (detail.wantCount || detail.favoriteCount || detail.viewCount) ? (
            <dl className="mt-4 grid grid-cols-3 gap-2">
              {[
                ["querem", detail.wantCount],
                ["guardaram", detail.favoriteCount],
                ["visualizações", detail.viewCount]
              ].map(([label, v]) => (
                <div key={label as string} className="rounded-xl border border-line bg-navy/40 px-3 py-2">
                  <dd className="font-display text-base font-bold text-ink">{v != null ? nf.format(v as number) : "—"}</dd>
                  <dt className="text-[11px] text-faint">{label}</dt>
                </div>
              ))}
            </dl>
          ) : null}

          <div className="mt-5 hidden gap-2 md:flex">{actions}</div>
          {loading && <DetailSkeleton />}

          {!loading && error && (
            <div className="mt-6 rounded-2xl border border-line bg-navy/40 p-5">
              <p className="text-sm text-ink">{error}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => setAttempt((a) => a + 1)} className="btn btn-ghost text-sm">Tentar de novo</button>
                <a href={listingUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost text-sm">
                  <IconExternal size={15} /> Abrir o anúncio original
                </a>
              </div>
            </div>
          )}

          {detail && detail.specs.length > 0 && (
            <section className="mt-7">
              <h3 className="font-display text-base font-bold text-white">Especificações</h3>
              <dl className="mt-3 divide-y divide-line/70 overflow-hidden rounded-2xl border border-line">
                {detail.specs.map((s) => (
                  <div key={`${s.label}-${s.value}`} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 bg-navy/30 px-4 py-2.5 text-sm">
                    <dt className="text-faint">{s.labelPt || s.label}</dt>
                    <dd className="font-medium text-ink">{s.valuePt || s.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {detail?.description && (
            <section className="mt-7">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-base font-bold text-white">Descrição</h3>
                {detail.descriptionPt && (
                  <button onClick={() => setShowOriginal((v) => !v)} className="text-xs font-semibold text-brand-300 hover:text-brand-200">
                    {showOriginal ? "Ver em português" : "Ver original em chinês"}
                  </button>
                )}
              </div>
              <div className="relative mt-3">
                <p className={`whitespace-pre-line text-sm leading-6 text-muted ${longDesc && !descOpen ? "max-h-40 overflow-hidden" : ""}`}>{desc}</p>
                {longDesc && !descOpen && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface to-transparent" />}
              </div>
              {longDesc && (
                <button onClick={() => setDescOpen((v) => !v)} className="mt-2 text-sm font-semibold text-brand-300 hover:text-brand-200">
                  {descOpen ? "Mostrar menos" : "Ler tudo"}
                </button>
              )}
            </section>
          )}

          {detail?.seller && <SellerCard s={detail.seller} />}

          {(detail || error) && (
            <p className="mt-6 text-xs leading-5 text-faint">
              Tradução automática. Preço convertido ao câmbio do BCE, sem portes internacionais nem taxa do agente.{" "}
              <a href={listingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-300 hover:text-brand-200">
                Anúncio original <IconExternal size={12} />
              </a>
            </p>
          )}
        </div>
        </div>
        {/* No telemóvel a compra fica sempre à mão, fixa em baixo */}
        <div className="absolute inset-x-0 bottom-0 z-10 flex gap-2 border-t border-line bg-surface/95 p-3 backdrop-blur md:hidden">{actions}</div>
      </motion.div>
    </div>,
    document.body
  );
}

function SellerCard({ s }: { s: NonNullable<ProductDetail["seller"]> }) {
  const [bioOpen, setBioOpen] = useState(false);
  const years = s.memberDays ? Math.floor(s.memberDays / 365) : null;
  const stats: [string, string | undefined][] = [
    ["vendas", s.soldCount != null ? nf.format(s.soldCount) : undefined],
    ["avaliações positivas", s.positiveRate],
    ["responde em", s.replyTime],
    ["taxa de resposta", s.replyRate]
  ];
  return (
    <section className="mt-7">
      <h3 className="font-display text-base font-bold text-white">Vendedor</h3>
      <div className="mt-3 rounded-2xl border border-line bg-navy/30 p-4">
        <div className="flex items-center gap-3">
          {s.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={s.avatar} alt="" className="h-11 w-11 rounded-full border border-line object-cover" />
          ) : (
            <span className="grid h-11 w-11 place-items-center rounded-full bg-surface2 font-bold text-brand-300">{s.name[0]}</span>
          )}
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{s.name}</p>
            <p className="text-xs text-faint">
              {[s.city, years ? `${years} ${years === 1 ? "ano" : "anos"} no Xianyu` : null, s.lastSeen].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
        {(s.verified || s.business) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {s.verified && <span className="chip border-brand-500/30 bg-brand-500/10 text-brand-200"><IconShield size={13} /> Identidade verificada</span>}
            {s.business && <span className="chip border-brand-500/30 bg-brand-500/10 text-brand-200">Loja registada</span>}
          </div>
        )}
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.filter(([, v]) => v).map(([label, v]) => (
            <div key={label} className="rounded-xl bg-surface/70 px-3 py-2">
              <dd className="font-display text-sm font-bold text-ink">{v}</dd>
              <dt className="text-[11px] leading-4 text-faint">{label}</dt>
            </div>
          ))}
        </dl>
        {(s.bioPt || s.bio) && (
          <>
            <p className={`mt-4 text-sm leading-6 text-muted ${bioOpen ? "" : "line-clamp-4"}`}>{s.bioPt || s.bio}</p>
            {(s.bioPt || s.bio || "").length > 180 && (
              <button onClick={() => setBioOpen((v) => !v)} className="mt-1 text-sm font-semibold text-brand-300 hover:text-brand-200">
                {bioOpen ? "Mostrar menos" : "Ler mais"}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div className="mt-7 space-y-3" aria-label="A carregar detalhes">
      <div className="skeleton h-4 w-28 rounded" />
      <div className="skeleton h-28 w-full rounded-2xl" />
      <div className="skeleton h-4 w-24 rounded" />
      <div className="skeleton h-4 w-full rounded" />
      <div className="skeleton h-4 w-5/6 rounded" />
      <div className="skeleton h-4 w-2/3 rounded" />
    </div>
  );
}
