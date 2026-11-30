"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { formatCny, toEur, isHttps, type Product } from "@community/shared";
import { hipobuyUrl } from "@/lib/hipobuy";
import { isFavorite, toggleFavorite } from "@/lib/favorites";
import { useToast } from "./Toast";
import { useProductViewer } from "./ProductViewer";
import { IconHeart, IconLink, IconCart } from "./icons";

export function ProductCard({ product, rate }: { product: Product; rate: number | null }) {
  const [fav, setFav] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const reduce = useReducedMotion();
  const toast = useToast();
  const openDetail = useProductViewer();
  useEffect(() => {
    const sync = () => setFav(isFavorite(product.id));
    sync();
    window.addEventListener("ca:favorites", sync);
    return () => window.removeEventListener("ca:favorites", sync);
  }, [product.id]);

  const eur = toEur(product.priceCny, rate);
  const img = isHttps(product.image) ? product.image : "";
  const title = product.titlePt || product.title;

  const directUrl = hipobuyUrl(product.id, product.marketplace);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(product.url);
      toast("Link copiado ✓ — cola no campo “Link do produto” da HipoBuy");
    } catch {
      toast("Não foi possível copiar.", "err");
    }
  }

  return (
    <motion.article
      whileHover={reduce ? undefined : { y: -6, rotateX: 2.5, rotateY: -1.5 }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
      style={{ transformPerspective: 900 }}
      className="product-card card group flex flex-col overflow-hidden"
    >
      <div className="relative aspect-square overflow-hidden bg-surface2">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={img}
            alt={title}
            loading="lazy"
            // imagens em cache podem carregar antes da hidratação: verifica `complete`
            ref={(el) => {
              if (el?.complete && !loaded) setLoaded(true);
            }}
            onLoad={() => setLoaded(true)}
            onError={() => setLoaded(true)}
            className={`product-img h-full w-full object-cover group-hover:scale-[1.06] ${loaded ? "opacity-100" : "opacity-0"}`}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-3xl text-faint">🛍️</div>
        )}
        {img && !loaded && <div className="skeleton absolute inset-0" aria-hidden />}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-navy/70 to-transparent" />
        <button
          type="button"
          onClick={() => openDetail(product)}
          aria-label={`Ver detalhes: ${title}`}
          className="absolute inset-0 cursor-zoom-in focus-visible:outline-offset-[-3px]"
        >
          <span className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-full border border-brand-400/30 bg-navy/85 px-3 py-1 text-[11px] font-semibold text-brand-100 opacity-0 backdrop-blur transition-[opacity,transform] duration-200 group-hover:translate-y-0 group-hover:opacity-100">
            Ver detalhes
          </span>
        </button>
        <span className="chip absolute left-2 top-2 bg-navy/80 capitalize backdrop-blur">{product.marketplace}</span>
        <button
          onClick={() => {
            const now = toggleFavorite(product);
            setFav(now);
            toast(now ? "Guardado nos favoritos ★" : "Removido dos favoritos");
          }}
          aria-label={fav ? "Remover dos favoritos" : "Guardar nos favoritos"}
          aria-pressed={fav}
          className={`absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full border border-line bg-navy/80 backdrop-blur transition-[color,transform] duration-200 active:scale-90 ${
            fav ? "text-rose-400" : "text-muted hover:text-white"
          }`}
        >
          <IconHeart size={17} />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <h3 className="text-sm font-semibold leading-snug text-ink">
          <button type="button" onClick={() => openDetail(product)} className="line-clamp-2 text-left transition-colors hover:text-brand-200" title={title}>
            {title}
          </button>
        </h3>
        {(product.conditionKind || product.inspection) && (
          <div className="flex flex-wrap gap-1">
            {product.condition && (
              <span
                title={product.condition}
                className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold ${
                  product.conditionKind === "novo" ? "bg-emerald-500/15 text-emerald-300" : "bg-surface2 text-muted"
                }`}
              >
                {product.conditionPt || product.condition}
              </span>
            )}
            {product.inspection && (
              <span title="验货宝 — inspeção oficial do Xianyu" className="rounded-md bg-brand-500/15 px-1.5 py-0.5 text-[10.5px] font-semibold text-brand-200">
                Com inspeção
              </span>
            )}
          </div>
        )}
        {product.title && title !== product.title && (
          <p className="line-clamp-1 text-xs text-faint" title={product.title}>{product.title}</p>
        )}
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          {product.priceCny != null ? (
            <>
              <span className="text-lg font-bold text-brand-300">{formatCny(product.priceCny)}</span>
              {eur && <span className="text-sm font-semibold text-brand-500">≈ {eur}</span>}
            </>
          ) : (
            <span className="text-sm text-faint">preço n/d</span>
          )}
        </div>
        {(product.sellerName || product.location) && (
          <p className="truncate text-xs text-faint">
            {[product.sellerName, product.sellerCredit && `crédito ${product.sellerCredit}`, product.location].filter(Boolean).join(" · ")}
          </p>
        )}
        <div className="mt-auto flex gap-1.5 pt-1.5">
          {/* Botão principal: abre o produto DIRETO na HipoBuy (com código de convite).
              Usamos <a> para o navegador não bloquear como popup. */}
          <a href={directUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary min-w-0 flex-1 px-2.5 py-2 text-xs">
            <IconCart size={15} /> HipoBuy
          </a>
          <button onClick={copyLink} aria-label="Copiar link" title="Copiar link" className="btn btn-ghost shrink-0 px-2.5 py-2"><IconLink size={15} /></button>
        </div>
      </div>
    </motion.article>
  );
}
