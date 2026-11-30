import { BRAND, type MarketplaceId } from "@community/shared";

/**
 * Link direto do produto na HipoBuy, com o código de convite da comunidade.
 * Códigos: 1688=0, Weidian=2, Taobao/Tmall=1; o Xianyu/Goofish entra pelo
 * canal 1 + &evoFrom=xianyu. Sem id, cai no "Pedido Personalizado".
 */
export function hipobuyUrl(id: string | undefined, marketplace: MarketplaceId): string {
  if (!id) return BRAND.links.hipobuyDiy;
  const code = marketplace === "e1688" ? 0 : marketplace === "weidian" ? 2 : 1;
  let u = `https://hipobuy.com/product/${code}/${encodeURIComponent(id)}?inviteCode=${BRAND.inviteCode}`;
  if (marketplace === "xianyu") u += "&evoFrom=xianyu";
  return u;
}

/**
 * Link para partilhar um produto: abre a página de detalhes da Community Rep
 * (preço em euros, compra pela HipoBuy com o convite), e daí o anúncio original.
 * Só o Xianyu tem página de detalhe; os outros marketplaces usam o link original.
 */
export function productShareUrl(p: { id: string; marketplace: MarketplaceId; url: string }): string {
  if (p.marketplace === "xianyu" && /^\d{6,}$/.test(p.id) && typeof window !== "undefined") {
    return `${window.location.origin}/produto/${p.id}`;
  }
  return p.url;
}
