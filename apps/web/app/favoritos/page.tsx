"use client";
import { useEffect, useState } from "react";
import { getRate } from "@/lib/api";
import { getFavorites } from "@/lib/favorites";
import { ProductCard } from "@/components/ProductCard";
import type { Product } from "@community/shared";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { IconHeart, IconSearch } from "@/components/icons";

export default function FavoritosPage() {
  const [items, setItems] = useState<Product[]>([]);
  const [rate, setRate] = useState<number | null>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const refresh = () => setItems(getFavorites());
    refresh();
    getRate().then((r) => setRate(r.rate));
    window.addEventListener("ca:favorites", refresh);
    return () => window.removeEventListener("ca:favorites", refresh);
  }, []);

  return (
    <div className="container-app py-10">
      <PageHeader
        title="Favoritos"
        icon={<IconHeart size={20} />}
        description={items.length ? `${items.length} ${items.length === 1 ? "produto guardado" : "produtos guardados"} neste dispositivo.` : "Os produtos que guardares aparecem aqui."}
      />
      {items.length === 0 ? (
        <EmptyState
          title="Ainda não tens favoritos"
          text="Nos resultados da pesquisa, carrega no coração de um produto para o guardar aqui."
          action={<Link href="/pesquisa" className="btn btn-primary"><IconSearch size={16} /> Pesquisar produtos</Link>}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          <AnimatePresence initial={false}>
            {items.map((p) => (
              <motion.div
                key={`${p.marketplace}-${p.id}`}
                className="h-full"
                layout={!reduce}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.25 }}
              >
                <ProductCard product={p} rate={rate} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
