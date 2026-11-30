"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Product, ProductDetail } from "@community/shared";
import { getRate } from "@/lib/api";
import { ProductDetailBody } from "./ProductViewer";
import { IconSearch } from "./icons";

/** Página do produto partilhado: o mesmo detalhe da janela, numa página própria. */
export function ProductPage({ product, item, error }: { product: Product; item: ProductDetail | null; error: string | null }) {
  const [rate, setRate] = useState<number | null>(null);
  useEffect(() => {
    getRate().then((r) => setRate(r.rate));
  }, []);

  return (
    <div className="container-app py-6 sm:py-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Produto do Xianyu partilhado na Community Rep</p>
        <Link href="/pesquisa" className="btn btn-ghost text-sm">
          <IconSearch size={15} /> Pesquisar outros produtos
        </Link>
      </div>
      <div className="card overflow-hidden">
        <ProductDetailBody
          product={product}
          rate={rate}
          state={item ? { status: "ok", item } : { status: "error", error: error || "Não foi possível carregar este anúncio." }}
          onRetry={() => window.location.reload()}
        />
      </div>
    </div>
  );
}
