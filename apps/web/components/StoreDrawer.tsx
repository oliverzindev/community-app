"use client";
/* eslint-disable @next/next/no-img-element -- avatares do Xianyu (alicdn) */
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { Product } from "@community/shared";
import { ProductCard } from "./ProductCard";

export interface StoreRequest {
  /** id numérico do vendedor (vem do detalhe do anúncio) */
  userId?: string;
  /** ou um anúncio dele: o servidor descobre o vendedor */
  itemId?: string;
  nick?: string;
  avatar?: string;
  /** "Só os desta pesquisa": filtra os resultados atuais por este vendedor */
  onFilter?: () => void;
}

type State =
  | { s: "loading" }
  | { s: "ok"; items: Product[]; url: string }
  | { s: "err"; error: string; url?: string };

/** Loja do vendedor: todos os anúncios dele à venda no Xianyu (Pro). */
export function StoreDrawer({ req, rate, onClose }: { req: StoreRequest; rate: number | null; onClose: () => void }) {
  const reduce = useReducedMotion();
  const [state, setState] = useState<State>({ s: "loading" });
  const [nick, setNick] = useState(req.nick);
  const [avatar, setAvatar] = useState(req.avatar);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ac = new AbortController();
    const qs = req.userId ? `user=${encodeURIComponent(req.userId)}` : `item=${encodeURIComponent(req.itemId || "")}`;
    fetch(`/api/loja?${qs}`, { signal: ac.signal, cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j.seller?.nick) setNick((n) => n || j.seller.nick);
        if (j.seller?.avatar) setAvatar((a) => a || j.seller.avatar);
        if (j.ok) setState({ s: "ok", items: j.items || [], url: j.url });
        else setState({ s: "err", error: j.error || "Não foi possível abrir a loja.", url: j.url });
      })
      .catch((e) => {
        if ((e as Error).name !== "AbortError") setState({ s: "err", error: "Não foi possível abrir a loja." });
      });
    return () => ac.abort();
  }, [req.userId, req.itemId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    panel.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const url = state.s === "ok" ? state.url : state.s === "err" ? state.url : undefined;

  return (
    <motion.div
      className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="loja-titulo"
        onClick={(e) => e.stopPropagation()}
        initial={reduce ? false : { x: 40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={reduce ? { opacity: 0 } : { x: 40, opacity: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="flex h-full w-full max-w-5xl flex-col overflow-hidden border-l border-line bg-navy outline-none"
      >
        <header className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-6">
          {avatar?.startsWith("https://") ? (
            <img src={avatar} alt="" className="h-10 w-10 rounded-full border border-line object-cover" />
          ) : (
            <span className="grid h-10 w-10 place-items-center rounded-full bg-surface2 font-bold text-brand-300">{(nick || "?")[0]}</span>
          )}
          <div className="min-w-0 flex-1">
            <h2 id="loja-titulo" className="truncate font-display text-lg font-extrabold text-ink">
              Loja de {nick || "vendedor"}
            </h2>
            <p className="text-xs text-faint">
              {state.s === "ok" ? `${state.items.length} produtos à venda` : state.s === "loading" ? "A abrir a loja…" : "Loja do vendedor no Xianyu"}
            </p>
          </div>
          {url && (
            <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost hidden px-3 py-2 text-sm sm:inline-flex">
              Abrir no Xianyu
            </a>
          )}
          <button type="button" onClick={onClose} aria-label="Fechar a loja" className="grid h-10 w-10 place-items-center rounded-xl border border-line text-muted hover:text-ink">
            ✕
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {(url || req.onFilter) && (
            <div className="mb-4 flex flex-wrap gap-2 sm:hidden">
              {url && (
                <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-3 py-2 text-sm">
                  Abrir no Xianyu
                </a>
              )}
            </div>
          )}
          {req.onFilter && (
            <button
              type="button"
              onClick={() => {
                req.onFilter?.();
                onClose();
              }}
              className="mb-4 text-sm font-semibold text-brand-300 hover:text-ink"
            >
              Ver só os produtos desta loja na pesquisa atual
            </button>
          )}

          {state.s === "loading" && (
            <>
              <p className="mb-3 text-sm text-muted">A ler a loja do vendedor no Xianyu. Pode demorar até um minuto.</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-hidden>
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="card overflow-hidden">
                    <div className="skeleton aspect-square" />
                    <div className="space-y-2 p-3"><div className="skeleton h-4 w-full rounded" /><div className="skeleton h-4 w-2/3 rounded" /></div>
                  </div>
                ))}
              </div>
            </>
          )}

          {state.s === "err" && (
            <div className="card p-6 text-center">
              <p className="text-ink">{state.error}</p>
              {state.url && <p className="mt-1 text-sm text-muted">Podes ver a loja diretamente no Xianyu.</p>}
              {state.url && (
                <a href={state.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-4 inline-flex px-4 py-2.5">
                  Abrir loja no Xianyu
                </a>
              )}
            </div>
          )}

          {state.s === "ok" &&
            (state.items.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {state.items.map((p) => (
                  <ProductCard key={p.id} product={p} rate={rate} />
                ))}
              </div>
            ) : (
              <p className="card p-6 text-center text-muted">Esta loja não tem produtos à venda neste momento.</p>
            ))}
        </div>
      </motion.div>
    </motion.div>
  );
}
