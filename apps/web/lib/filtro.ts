/*
 * Filtros dos resultados (preço, estado, lojas), partilhados pelo site e pelo servidor.
 * O servidor usa-os para ir buscar páginas do Xianyu até haver produtos suficientes que
 * passem nos filtros (a API do Xianyu não filtra por preço nem por estado).
 */
import { cnyToEur, type Product } from "@community/shared";

export type Conditions = { novo: boolean; usado: boolean; inspecao: boolean };

/** Filtros enviados ao servidor (preço em euros). */
export interface Filtro {
  minEur?: number | null;
  maxEur?: number | null;
  novo?: boolean;
  usado?: boolean;
  inspecao?: boolean;
  melhores?: boolean;
  confiavel?: boolean;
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

/**
 * Critério de "melhor loja" para um produto (os dados do vendedor vêm em cada produto):
 * crédito excelente no Xianyu, loja 鱼小铺, ou pelo menos 5 avaliações com 50%+ positivas.
 */
export function isGoodShop(p: Product): boolean {
  const n = p.sellerReviews || 0;
  return !!p.trustedSeller || !!p.sellerIsShop || (n >= 5 && (p.sellerPositiveRate ?? 0) >= 50);
}

/** Lê um preço escrito pela pessoa ("100", "99,90"); vazio ou inválido = sem limite. */
export function lerPreco(s: string | number | null | undefined): number | null {
  if (s == null || s === "") return null;
  const n = typeof s === "number" ? s : parseFloat(String(s).replace(",", ".").trim());
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Limpa um filtro vindo de fora (pedido ao servidor). Devolve null se não houver nada ligado. */
export function limparFiltro(raw: unknown): Filtro | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  let minEur = lerPreco(r.minEur as number);
  let maxEur = lerPreco(r.maxEur as number);
  if (minEur != null && maxEur != null && minEur > maxEur) [minEur, maxEur] = [maxEur, minEur];
  const f: Filtro = {
    minEur: minEur && minEur > 0 ? Math.min(minEur, 1e6) : null,
    maxEur: maxEur != null ? Math.min(maxEur, 1e6) : null,
    novo: r.novo === true,
    usado: r.usado === true,
    inspecao: r.inspecao === true,
    melhores: r.melhores === true,
    confiavel: r.confiavel === true
  };
  return filtroLigado(f) ? f : null;
}

export function filtroLigado(f: Filtro | null | undefined): boolean {
  return !!f && (f.minEur != null || f.maxEur != null || !!f.novo || !!f.usado || !!f.inspecao || !!f.melhores || !!f.confiavel);
}

/**
 * O produto passa no filtro? `rate` = CNY→EUR. Sem câmbio, o filtro de preço não se aplica
 * (antes escondia tudo, e parecia que a pesquisa não carregava).
 */
export function passaFiltro(p: Product, f: Filtro, rate: number | null, pro: boolean): boolean {
  if ((f.minEur != null || f.maxEur != null) && rate) {
    if (p.priceCny == null) return false;
    const eur = cnyToEur(p.priceCny, rate); // o mesmo euro que aparece no cartão
    if (f.minEur != null && eur < f.minEur) return false;
    if (f.maxEur != null && eur > f.maxEur) return false;
  }
  if (pro && f.melhores && !isGoodShop(p)) return false;
  if (pro && f.confiavel && !p.trustedSeller) return false;
  return matchesConditions(p, { novo: !!f.novo, usado: !!f.usado, inspecao: !!f.inspecao });
}
