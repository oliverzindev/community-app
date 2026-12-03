"use client";
/* eslint-disable @next/next/no-img-element -- avatares do Xianyu (alicdn), já otimizados */
import { useMemo } from "react";
import type { Product } from "@community/shared";

export interface Shop {
  nick: string;
  /** um anúncio deste vendedor (para descobrir a loja) */
  itemId: string;
  avatar?: string;
  reviews?: number;
  rate?: number;
  trusted: boolean;
  isShop: boolean;
  count: number;
  score: number;
}

/**
 * "Melhores lojas" (as 优质鱼塘/鱼小铺 do Xianyu): agrupa os vendedores dos resultados carregados e
 * ordena por avaliações positivas (ponderadas pelo nº de avaliações), crédito e nº de produtos aqui.
 */
/**
 * Critério de "melhor loja" para um produto (os dados do vendedor vêm em cada produto):
 * crédito excelente no Xianyu, loja 鱼小铺, ou pelo menos 5 avaliações com 50%+ positivas.
 * Usado no filtro "Melhores lojas" e na lista de lojas, para os dois baterem certo.
 */
export function isGoodShop(p: Product): boolean {
  const n = p.sellerReviews || 0;
  return !!p.trustedSeller || !!p.sellerIsShop || (n >= 5 && (p.sellerPositiveRate ?? 0) >= 50);
}

export function rankShops(items: Product[]): Shop[] {
  const by = new Map<string, Shop>();
  for (const p of items) {
    if (!p.sellerName) continue;
    const s = by.get(p.sellerName) || { nick: p.sellerName, itemId: p.id, trusted: false, isShop: false, count: 0, score: 0 };
    s.count++;
    s.avatar ||= p.sellerAvatar;
    if (p.sellerReviews != null) s.reviews = Math.max(s.reviews || 0, p.sellerReviews);
    if (p.sellerPositiveRate != null) s.rate = p.sellerPositiveRate;
    s.trusted ||= !!p.trustedSeller;
    s.isShop ||= !!p.sellerIsShop;
    if (p.allPositive && s.rate == null) s.rate = 100;
    by.set(p.sellerName, s);
  }
  const out: Shop[] = [];
  for (const s of by.values()) {
    const n = s.reviews || 0;
    // média bayesiana: poucas avaliações puxam para 80%, muitas valem o que dizem
    // sem avaliações conta como 60%; quem tem muitas avaliações ganha até +8
    const rate = s.rate != null ? (s.rate * n + 80 * 30) / (n + 30) : 60;
    s.score = rate + (s.trusted ? 8 : 0) + (s.isShop ? 3 : 0) + Math.min(s.count, 5) * 1.5 + Math.min(Math.log10(n + 1), 4) * 2;
    // entram as lojas com algum historial: crédito excelente, loja (鱼小铺) ou pelo menos 5 avaliações com ≥50% positivas
    if (s.trusted || s.isShop || (n >= 5 && (s.rate ?? 0) >= 50)) out.push(s);
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 8);
}

export function BestShops({
  items,
  selected,
  onSelect,
  onOpen,
  locked = false,
  onLocked
}: {
  items: Product[];
  selected: string | null;
  onSelect: (nick: string | null) => void;
  /** abre a loja completa do vendedor (todos os produtos, não só os desta pesquisa) */
  onOpen?: (shop: Shop) => void;
  locked?: boolean;
  onLocked?: () => void;
}) {
  const shops = useMemo(() => rankShops(items), [items]);
  if (shops.length < 2 && !selected) return null;
  return (
    <section aria-labelledby="melhores-lojas" className="mb-4">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 id="melhores-lojas" className="flex items-center gap-2 font-display text-sm font-extrabold uppercase text-ink">
          Melhores lojas
          {locked && <span className="rounded-full bg-royal/20 px-1.5 py-px font-sans text-[10px] font-bold normal-case text-brand-300">🔒 Pro para abrir a loja</span>}
        </h2>
        <span className="text-xs text-faint">toca numa loja para ver todos os produtos dela</span>
      </div>
      <ul className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
        {shops.map((s) => {
          const on = selected === s.nick;
          return (
            <li key={s.nick} className="shrink-0">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => (locked ? onLocked?.() : on ? onSelect(null) : onOpen ? onOpen(s) : onSelect(s.nick))}
                className={`flex w-56 items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${
                  on ? "border-royal bg-royal/15" : "border-line bg-surface hover:border-royal/60"
                }`}
              >
                {s.avatar ? (
                  <img src={s.avatar} alt="" width={40} height={40} referrerPolicy="no-referrer" className="h-10 w-10 shrink-0 rounded-full object-cover" />
                ) : (
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface2 font-bold">{s.nick.slice(0, 1)}</span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-ink">{s.nick}</span>
                  <span className="block truncate text-[11px] text-faint">
                    {s.rate != null ? `${s.rate}% positivas` : "Sem avaliações"}
                    {s.reviews ? ` · ${s.reviews} avaliações` : ""}
                  </span>
                  <span className="mt-0.5 flex gap-1 text-[10.5px] font-semibold">
                    {s.trusted && <span className="rounded bg-emerald-400/12 px-1 text-emerald-300">Confiável</span>}
                    <span className="rounded bg-[#20232B] px-1 text-muted">{s.count} {s.count === 1 ? "produto" : "produtos"}</span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {selected && (
        <p className="mt-2 flex items-center gap-2 text-xs text-muted">
          A mostrar só produtos de <span className="font-semibold text-ink">{selected}</span>
          <button type="button" onClick={() => onSelect(null)} className="rounded-full border border-line px-2 py-0.5 font-semibold hover:border-royal">
            Ver todos
          </button>
        </p>
      )}
    </section>
  );
}
