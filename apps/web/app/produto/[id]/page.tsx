/*
 * Página partilhável de um produto: /produto/<id do Xianyu>.
 * É o link que o botão "copiar link" copia. Quem o abre vê o detalhe na
 * Community Rep (preço em euros, compra pela HipoBuy com o convite) e daí
 * pode ir ao anúncio original. Os metadados dão uma pré-visualização com foto,
 * nome e preço no WhatsApp/Discord.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BRAND, formatCny, toEur, type Product, type ProductDetail } from "@community/shared";
import { getXianyuDetail } from "@/lib/server/product-detail";
import { getRate } from "@/lib/server/exchange";
import { joaConfigured } from "@/lib/server/justoneapi";
import { ProductPage } from "@/components/ProductPage";
import { currentUser } from "@/lib/server/account";
import Link from "next/link";

// exige conta (lê a sessão), por isso é gerada a cada pedido; o detalhe tem cache de 30 min no servidor
export const dynamic = "force-dynamic";

type Load = { item: ProductDetail | null; error: string | null };

async function load(id: string): Promise<Load> {
  if (!joaConfigured()) return { item: null, error: "O detalhe do produto não está ligado neste ambiente." };
  try {
    return { item: await getXianyuDetail(id), error: null };
  } catch (e: any) {
    return {
      item: null,
      error: e?.code === "QUOTA" ? "O serviço de detalhe atingiu o limite. Tenta mais tarde." : "Não foi possível carregar este anúncio agora."
    };
  }
}

export async function generateMetadata(props: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const params = await props.params;
  if (!/^\d{6,}$/.test(params.id)) return {};
  const [{ item }, { rate }] = await Promise.all([load(params.id), getRate()]);
  if (!item) return { title: "Produto do Xianyu", description: BRAND.description };
  const name = item.titlePt || item.title;
  const eur = toEur(item.priceCny, rate);
  const price = item.priceCny != null ? `${formatCny(item.priceCny)}${eur ? ` (≈ ${eur})` : ""}` : "";
  const description = `${price ? price + " · " : ""}Vê fotos, especificações e compra pela HipoBuy na ${BRAND.name}.`;
  return {
    title: name.slice(0, 70),
    description,
    alternates: { canonical: `/produto/${params.id}` },
    openGraph: { type: "website", title: name.slice(0, 90), description, images: item.images.slice(0, 1).map((url) => ({ url })) },
    twitter: { card: "summary_large_image", title: name.slice(0, 70), description, images: item.images.slice(0, 1) }
  };
}

export default async function Page(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  if (!/^\d{6,}$/.test(params.id)) notFound();
  // ver o produto exige conta: sem sessão não se gasta nenhum pedido ao fornecedor
  const { user } = await currentUser();
  if (!user) {
    const next = encodeURIComponent(`/produto/${params.id}`);
    return (
      <div className="container-app py-16">
        <div className="card mx-auto max-w-lg p-8 text-center">
          <h1 className="font-display text-2xl font-black uppercase text-ink">Entra para ver este produto</h1>
          <p className="mt-2 text-sm text-muted">
            Alguém partilhou contigo um produto do Xianyu. Com uma conta grátis vês as fotos, as especificações traduzidas e o preço em euros.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Link href={`/registo?next=${next}`} className="btn btn-primary flex-1 py-3">Criar conta grátis</Link>
            <Link href={`/login?next=${next}`} className="btn btn-ghost flex-1 py-3">Já tenho conta</Link>
          </div>
        </div>
      </div>
    );
  }
  const { item, error } = await load(params.id);
  const product: Product = {
    id: params.id,
    marketplace: "xianyu",
    url: item?.url || `https://h5.m.goofish.com/item?id=${params.id}`,
    title: item?.title || "Produto do Xianyu",
    titlePt: item?.titlePt,
    priceCny: item?.priceCny ?? null,
    image: item?.images[0] || "",
    images: item?.images,
    location: item?.location
  };
  return <ProductPage product={product} item={item} error={error} />;
}
