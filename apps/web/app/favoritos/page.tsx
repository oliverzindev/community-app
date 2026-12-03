"use client";
import { useEffect, useState } from "react";
import { getRate } from "@/lib/api";
import { favoritesLoaded, getFavorites } from "@/lib/favorites";
import { useAccount } from "@/components/Account";
import { ProductCard } from "@/components/ProductCard";
import type { Product } from "@community/shared";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { IconHeart, IconSearch } from "@/components/icons";

export default function FavoritosPage() {
  const { ready, user, gate } = useAccount();
  const [items, setItems] = useState<Product[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [rate, setRate] = useState<number | null>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const refresh = () => {
      setItems([...getFavorites()]);
      setLoaded(favoritesLoaded());
    };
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
        description={user && items.length ? `${items.length} ${items.length === 1 ? "produto guardado" : "produtos guardados"} na tua conta.` : "Os produtos que guardares ficam na tua conta, em qualquer dispositivo."}
      />
      {!ready || (user && !loaded) ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5" aria-label="A carregar favoritos">
          {Array.from({ length: 5 }).map((_, i) => <div key={i} className="card skeleton aspect-[3/4]" />)}
        </div>
      ) : !user ? (
        <EmptyState
          title="Entra para ver os teus favoritos"
          text="Os favoritos ficam guardados na tua conta e aparecem em qualquer dispositivo."
          action={<button type="button" onClick={() => gate("login")} className="btn btn-primary">Entrar</button>}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="Ainda não tens favoritos"
          text="Nos resultados da pesquisa, carrega no coração de um produto para o guardar aqui."
          action={<Link href="/pesquisa" className="btn btn-primary"><IconSearch size={16} /> Pesquisar produtos</Link>}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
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
