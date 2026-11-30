"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { BRAND, formatCny, toEur, isHttps, type Product } from "@community/shared";
import { isFavorite, toggleFavorite } from "@/lib/favorites";
import { useToast } from "./Toast";
import { IconHeart, IconLink, IconCart } from "./icons";

export function ProductCard({ product, rate }: { product: Product; rate: number | null }) {
  const [fav, setFav] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const reduce = useReducedMotion();
  const toast = useToast();
  useEffect(() => setFav(isFavorite(product.id)), [product.id]);

  const eur = toEur(product.priceCny, rate);
  const img = isHttps(product.image) ? product.image : "";
  const title = product.titlePt || product.title;

  // Link direto de produto na HipoBuy. Códigos: 1688=0, Weidian=2, Taobao/Tmall=1;
  // o Xianyu/Goofish entra pelo canal 1 + &evoFrom=xianyu (mesmo formato da EVO).
  const directUrl = product.id
    ? (() => {
        const m = product.marketplace;
        const code = m === "e1688" ? 0 : m === "weidian" ? 2 : 1;
        let u = `https://hipobuy.com/product/${code}/${encodeURIComponent(product.id)}?inviteCode=${BRAND.inviteCode}`;
        if (m === "xianyu") u += "&evoFrom=xianyu";
        return u;
      })()
    : null;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(product.url);
      toast("Link copiado ✓ — cola no campo “Link do produto” da HipoBuy");
    } catch {
      toast("Não foi possível copiar.", "err");
    }
  }
  async function copyName() {
    // Nome original em chinês — é o que o comprador na China entende melhor;
    // cola-se no campo "Nome do produto" do Pedido Personalizado.
    const name = (product.title || product.titlePt || "").trim();
    if (!name) {
      toast("Sem nome para copiar.", "err");
      return;
    }
    try {
      await navigator.clipboard.writeText(name);
      toast("Nome em chinês copiado ✓ — cola em “Nome do produto”");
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
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-ink" title={title}>
          {title}
        </h3>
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
          <a href={directUrl ?? BRAND.links.hipobuyDiy} target="_blank" rel="noopener noreferrer" className="btn btn-primary min-w-0 flex-1 px-2.5 py-2 text-xs">
            <IconCart size={15} /> HipoBuy
          </a>
          <button onClick={copyName} aria-label="Copiar nome em chinês" title="Copiar nome em chinês" className="btn btn-ghost shrink-0 px-2 py-2 text-xs font-semibold">中文</button>
          <button onClick={copyLink} aria-label="Copiar link" title="Copiar link" className="btn btn-ghost shrink-0 px-2.5 py-2"><IconLink size={15} /></button>
        </div>
      </div>
    </motion.article>
  );
}
