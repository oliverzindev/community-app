import type { Product } from "@community/shared";

export interface Badge {
  key: string;
  label: string;
  /** Texto original do Xianyu, para o tooltip. */
  title: string;
  tone: "trust" | "hot" | "deal" | "info";
}

/** Selos do Xianyu em português, por ordem de importância para quem compra. */
export function productBadges(p: Product): Badge[] {
  const b: Badge[] = [];
  if (p.trustedSeller) b.push({ key: "trust", label: "Vendedor confiável", title: "卖家信用极好 — crédito do vendedor excelente no Xianyu", tone: "trust" });
  if (p.wants && p.wants >= 20) b.push({ key: "hot", label: `Mais procurado · ${p.wants}`, title: `${p.wants}人想要 — ${p.wants} pessoas querem este anúncio`, tone: "hot" });
  else if (p.wants && p.wants >= 3) b.push({ key: "hot", label: `${p.wants} querem`, title: `${p.wants}人想要 — ${p.wants} pessoas querem este anúncio`, tone: "hot" });
  if (p.priceDropCny && p.priceDropCny > 0) b.push({ key: "drop", label: `Baixou ¥${p.priceDropCny}`, title: `已降${p.priceDropCny}元 — o preço já baixou ¥${p.priceDropCny}`, tone: "deal" });
  if (p.allPositive) b.push({ key: "pos", label: "100% positivas", title: "百分百好评 — todas as avaliações do vendedor são positivas", tone: "trust" });
  if (p.ship48h) b.push({ key: "48h", label: "Envio em 48 h", title: "48小时发货 — o vendedor envia em 48 horas", tone: "info" });
  if (p.returns7d) b.push({ key: "7d", label: "Devolução 7 dias", title: "七天无理由退货 — devolução em 7 dias sem justificação", tone: "info" });
  if (p.returnIfNotAsDescribed) b.push({ key: "desc", label: "Devolução se não corresponder", title: "描述不符包邮退 — devolução com portes pagos se não corresponder à descrição", tone: "info" });
  return b;
}

export const BADGE_TONE: Record<Badge["tone"], string> = {
  trust: "bg-emerald-400/12 text-emerald-300",
  hot: "bg-orange-400/12 text-orange-300",
  deal: "bg-royal/15 text-brand-200",
  info: "bg-[#20232B] text-muted"
};
