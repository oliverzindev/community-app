"use client";
import { MARKETPLACES, type MarketplaceId, type Product } from "@community/shared";
import { MarketLogo } from "./MarketLogo";

export type Conditions = { novo: boolean; usado: boolean; inspecao: boolean };
export type ShopFilters = { melhores: boolean; confiavel: boolean };
export interface FilterState {
  priceMin: string;
  priceMax: string;
  marketplaces: Record<MarketplaceId, boolean>;
  conditions: Conditions;
  lojas: ShopFilters;
}

export function emptyFilters(): FilterState {
  return {
    priceMin: "",
    priceMax: "",
    marketplaces: { xianyu: true, taobao: false, e1688: false, weidian: false, jd: false },
    conditions: { novo: false, usado: false, inspecao: false },
    lojas: { melhores: false, confiavel: false }
  };
}

const CONDS: { key: keyof Conditions; label: string; hint: string }[] = [
  { key: "novo", label: "Novo", hint: "Estado “全新” no Xianyu ou no título do anúncio" },
  { key: "usado", label: "Usado", hint: "Inclui “quase novo” e com marcas de uso" },
  { key: "inspecao", label: "Com inspeção", hint: "Verificado pelo serviço 验货宝 do Xianyu" }
];

const LOJAS: { key: keyof ShopFilters; label: string; hint: string }[] = [
  { key: "melhores", label: "Melhores lojas", hint: "Crédito excelente, loja 鱼小铺 ou 5+ avaliações com 50%+ positivas" },
  { key: "confiavel", label: "Vendedor confiável", hint: "Só vendedores com crédito excelente no Xianyu (信用极好)" }
];

export function Filters({
  value,
  counts,
  onChange,
  onApply,
  shopsLocked = false,
  onLocked
}: {
  value: FilterState;
  counts: Partial<Record<MarketplaceId, number>>;
  onChange: (f: FilterState) => void;
  onApply: () => void;
  /** limpa todos os filtros (os filtros aplicam-se sozinhos ao mudar) */
  /** Plano Grátis: os filtros de lojas aparecem com cadeado e abrem a janela do Pro. */
  shopsLocked?: boolean;
  onLocked?: () => void;
}) {
  return (
    <aside className="card h-max p-4">
      <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
        <span className="text-brand-300">⇅</span> Filtros
      </h3>

      <div className="mt-4">
        <p className="label">Preço (EUR)</p>
        <div className="mt-2 flex gap-2">
          <input
            inputMode="decimal"
            aria-label="Preço mínimo em euros"
            value={value.priceMin}
            onChange={(e) => onChange({ ...value, priceMin: e.target.value })}
            placeholder="€ Mín."
            className="input py-2 text-sm"
          />
          <input
            inputMode="decimal"
            aria-label="Preço máximo em euros"
            value={value.priceMax}
            onChange={(e) => onChange({ ...value, priceMax: e.target.value })}
            placeholder="€ Máx."
            className="input py-2 text-sm"
          />
        </div>
      </div>

      <div className="mt-5">
        <p className="label">Marketplace</p>
        <div className="mt-2 space-y-1">
          {MARKETPLACES.map((m) => (
            <label
              key={m.id}
              className={`flex items-center justify-between rounded-lg px-1.5 py-1.5 ${m.live ? "cursor-pointer hover:bg-surface2/50" : "opacity-50"}`}
            >
              <span className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  disabled={!m.live}
                  checked={value.marketplaces[m.id]}
                  onChange={(e) => onChange({ ...value, marketplaces: { ...value.marketplaces, [m.id]: e.target.checked } })}
                  className="h-4 w-4 accent-royal"
                />
                <MarketLogo id={m.id} size={18} /> {m.label}
              </span>
              <span className="text-xs text-faint">{m.live ? counts[m.id] ?? "" : "em breve"}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="mt-5">
        <p className="label">Estado</p>
        <div className="mt-2 space-y-1">
          {CONDS.map((c) => (
            <label key={c.key} className="flex cursor-pointer items-start gap-2 rounded-lg px-1.5 py-1.5 text-sm hover:bg-surface2/50">
              <input
                type="checkbox"
                checked={value.conditions[c.key]}
                onChange={(e) => onChange({ ...value, conditions: { ...value.conditions, [c.key]: e.target.checked } })}
                className="mt-0.5 h-4 w-4 accent-royal"
              />
              <span className="flex flex-col">
                <span>{c.label}</span>
                <span className="text-[11px] leading-4 text-faint">{c.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className="mt-5">
        <p className="label flex items-center gap-2">
          Lojas {shopsLocked && <span className="rounded-full bg-royal/20 px-1.5 py-px text-[10px] font-bold normal-case tracking-normal text-brand-300">🔒 Pro</span>}
        </p>
        <div className="mt-2 space-y-1">
          {LOJAS.map((c) => (
            <label key={c.key} className="flex cursor-pointer items-start gap-2 rounded-lg px-1.5 py-1.5 text-sm hover:bg-surface2/50">
              <input
                type="checkbox"
                checked={!shopsLocked && value.lojas[c.key]}
                onChange={(e) => {
                  if (shopsLocked) {
                    e.preventDefault();
                    onLocked?.();
                    return;
                  }
                  onChange({ ...value, lojas: { ...value.lojas, [c.key]: e.target.checked } });
                }}
                className="mt-0.5 h-4 w-4 accent-royal"
              />
              <span className="flex flex-col">
                <span>{c.label}</span>
                <span className="text-[11px] leading-4 text-faint">{c.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      {filtersActive(value) && (
        <button type="button" onClick={onApply} className="btn btn-ghost mt-5 w-full">Limpar filtros</button>
      )}
    </aside>
  );
}

/**
 * Estado do produto: a etiqueta oficial do Xianyu (conditionKind) quando existe; senão,
 * o que o vendedor escreveu no título (全新 / 未拆封 = novo; 二手 / 95新 / 九成新 = usado).
 * Sem nada dito, conta como usado: no Xianyu quase tudo é em segunda mão.
 */
export function conditionOf(p: Product): "novo" | "usado" {
  if (p.conditionKind === "novo" || p.conditionKind === "usado") return p.conditionKind;
  const t = p.title || ""; // título original, em chinês
  if (/全新|未拆|未开封|未使用|没拆|吊牌还在|带吊牌/.test(t) && !/非全新|不是全新|仅拆封/.test(t)) return "novo";
  return "usado";
}

/**
 * Filtros de estado: Novo/Usado (com os dois marcados aceita os dois) e "Com inspeção"
 * (验货宝), que é um requisito extra combinável com Novo/Usado.
 */
export function matchesConditions(p: Product, c: Conditions): boolean {
  if (c.novo !== c.usado) {
    const k = conditionOf(p);
    if (c.novo && k !== "novo") return false;
    if (c.usado && k !== "usado") return false;
  }
  if (c.inspecao && !p.inspection) return false;
  return true;
}

/** Algum filtro ligado? */
export function filtersActive(f: FilterState): boolean {
  return !!(f.priceMin.trim() || f.priceMax.trim() || f.conditions.novo || f.conditions.usado || f.conditions.inspecao || f.lojas.melhores || f.lojas.confiavel);
}
