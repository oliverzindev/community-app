"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { formatCny, toEur, isHttps, type Product } from "@community/shared";
import { hipobuyUrl, productShareUrl } from "@/lib/hipobuy";
import { isFavorite, toggleFavorite } from "@/lib/favorites";
import { useToast } from "./Toast";
import { useProductViewer } from "./ProductViewer";
import { useAccount } from "./Account";
import { productBadges, BADGE_TONE } from "@/lib/badges";
import { IconHeart, IconLink, IconCart } from "./icons";

export function ProductCard({ product, rate }: { product: Product; rate: number | null }) {
  const [fav, setFav] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const reduce = useReducedMotion();
  const toast = useToast();
  const openDetail = useProductViewer();
  const { user, gate } = useAccount();
  // sem sessão, qualquer ação no cartão pede login
  const precisaLogin = (e?: React.SyntheticEvent) => {
    if (user) return false;
    e?.preventDefault();
    gate("login");
    return true;
  };
  useEffect(() => {
    const sync = () => setFav(isFavorite(product.id));
    sync();
    window.addEventListener("ca:favorites", sync);
    return () => window.removeEventListener("ca:favorites", sync);
  }, [product.id]);

  const eur = toEur(product.priceCny, rate);
  const full = isHttps(product.image) ? product.image : "";
  // miniatura leve para a grelha (o original pode ter vários MB); se falhar, volta ao original
  const [usarOriginal, setUsarOriginal] = useState(false);
  const img = usarOriginal ? full : miniatura(full);
  const title = product.titlePt || product.title;
  const badges = productBadges(product);

  const directUrl = hipobuyUrl(product.id, product.marketplace);

  async function copyLink() {
    if (precisaLogin()) return;
    try {
      await navigator.clipboard.writeText(productShareUrl(product));
      toast("Link do produto copiado. Podes partilhá-lo com quem quiseres");
    } catch {
      toast("Não foi possível copiar.", "err");
    }
  }

  return (
    <motion.article
      whileHover={reduce ? undefined : { y: -6, rotateX: 2.5, rotateY: -1.5 }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
      style={{ transformPerspective: 900 }}
      className="product-card card group flex h-full flex-col overflow-hidden"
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
            onError={() => (img !== full ? setUsarOriginal(true) : setLoaded(true))}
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
            if (precisaLogin()) return;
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
        {/* Título: no máx. 2 linhas e 70 letras, sempre com a mesma altura.
            (o limite de linhas tem de estar num <span>: em <button> os navegadores ignoram-no) */}
        <h3 className="min-h-[2.6rem] text-sm font-semibold leading-snug text-ink">
          <button type="button" onClick={() => openDetail(product)} className="block w-full text-left transition-colors hover:text-brand-300" title={title}>
            <span className="line-clamp-2 break-words">{clip(title, 70)}</span>
          </button>
        </h3>
        {/* estado e inspeção numa única linha de altura fixa (vazia quando não há) */}
        <div className="flex h-5 gap-1 overflow-hidden">
            {product.condition && (
              <span
                title={product.condition}
                className={`min-w-0 truncate whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold ${
                  product.conditionKind === "novo" ? "bg-ink font-bold text-navy" : "bg-[#20232B] text-muted"
                }`}
              >
                {product.conditionPt || product.condition}
              </span>
            )}
            {product.inspection && (
              <span title="验货宝: inspeção oficial do Xianyu" className="shrink-0 whitespace-nowrap rounded-md bg-brand-500/15 px-1.5 py-0.5 text-[10.5px] font-semibold text-brand-200">
                Com inspeção
              </span>
            )}
        </div>
        {/* selos do vendedor (confiável, mais procurado, baixou…); sem selos, mostra o título original */}
        {badges.length > 0 ? (
          <div className="flex h-5 gap-1 overflow-hidden">
            {badges.slice(0, 2).map((bd, i) => (
              <span
                key={bd.key}
                title={bd.title}
                className={`whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold ${BADGE_TONE[bd.tone]} ${i === 0 ? "shrink-0" : "min-w-0 truncate"}`}
              >
                {bd.label}
              </span>
            ))}
          </div>
        ) : (
          <p className="h-5 truncate pt-0.5 text-xs text-faint" title={product.title}>
            {product.title && title !== product.title ? product.title : ""}
          </p>
        )}
        {/* preço em ¥ e € sempre em duas linhas fixas */}
        <div className="leading-tight">
          {product.priceCny != null ? (
            <>
              <p className="truncate font-display text-lg font-extrabold text-ink">{formatCny(product.priceCny)}</p>
              <p className="h-5 truncate text-sm font-semibold text-brand-300">{eur ? `≈ ${eur}` : ""}</p>
            </>
          ) : (
            <p className="h-[2.85rem] text-sm text-faint">preço n/d</p>
          )}
        </div>
        <p className="h-4 truncate text-xs text-faint">
          {[product.sellerName, product.sellerCredit && `crédito ${product.sellerCredit}`, product.location].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-auto flex gap-1.5 pt-1.5">
          {/* Botão principal: abre o produto DIRETO na HipoBuy (com código de convite).
              Usamos <a> para o navegador não bloquear como popup. */}
          <a href={directUrl} onClick={precisaLogin} target="_blank" rel="noopener noreferrer" className="btn btn-primary min-w-0 flex-1 px-2.5 py-2 text-xs">
            <IconCart size={15} /> HipoBuy
          </a>
          <button onClick={copyLink} aria-label="Copiar link" title="Copiar link" className="btn btn-ghost shrink-0 px-2.5 py-2"><IconLink size={15} /></button>
        </div>
      </div>
    </motion.article>
  );
}

/** Corta textos longos (os títulos do Xianyu são muitas vezes a descrição inteira). */
function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(" ");
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:–-]+$/, "") + "…";
}

/** Miniatura das imagens do Alibaba/Xianyu (alicdn): 400 px em vez do original. */
export function miniatura(url: string, px = 400): string {
  if (!url || !/^https:\/\/[^/]*alicdn\.com\//.test(url)) return url;
  if (/_\d+x\d+[^/]*$/.test(url)) return url; // já tem tamanho
  if (!/\.(jpe?g|png|webp)$/i.test(url.split("?")[0])) return url;
  return `${url.split("?")[0]}_${px}x${px}q90.jpg`;
}
