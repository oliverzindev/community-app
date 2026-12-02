"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AnimatedBadge } from "./AnimatedBadge";

/** O que o site faz, em três passos curtos, a passar no balão ao lado do selo. */
const BALOES = [
  { de: "ténis Nike", para: "耐克球鞋", nota: "Tradução automática" },
  { de: "¥ 3000", para: "≈ 471 €", nota: "Preço em euros" },
  { de: "Gostei", para: "Comprar na HipoBuy", nota: "Parceiro oficial" }
];

/** Selo animado da marca e o logótipo da HipoBuy (parceiro oficial) a flutuar, com um balão que mostra o fluxo pesquisar → converter → comprar. */
export function AuthShowcase() {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((n) => (n + 1) % BALOES.length), 2800);
    return () => clearInterval(t);
  }, [reduce]);
  const b = BALOES[i];

  return (
    <div className="relative mx-auto my-6 flex w-full max-w-[300px] flex-col items-center" aria-hidden>
      {/* brilho azul por trás do selo */}
      <span className="pointer-events-none absolute left-1/2 top-[56%] h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-royal/25 blur-3xl" />

      {/* balão */}
      <div className="relative z-10 mb-3 h-[74px] w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={i}
            initial={reduce ? false : { opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="relative mx-auto w-fit rounded-2xl border border-royal/40 bg-surface2/90 px-4 py-2.5 shadow-[0_10px_30px_-12px_rgba(46,91,255,.6)] backdrop-blur"
          >
            <p className="text-[11px] font-semibold text-brand-300">{b.nota}</p>
            <p className="mt-0.5 whitespace-nowrap text-sm font-bold text-ink">
              {b.de} <span className="mx-1 text-royal">→</span> {b.para}
            </p>
            {/* bico do balão */}
            <span className="absolute -bottom-[7px] left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-b border-r border-royal/40 bg-surface2" />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* selo a flutuar */}
      <motion.div
        className="relative"
        animate={reduce ? undefined : { y: [0, -10, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      >
        <AnimatedBadge size={196} />
      </motion.div>

      {/* HipoBuy (parceiro oficial): logótipo oficial, sem alterações, num círculo branco a flutuar ao lado */}
      <motion.div
        className="absolute bottom-10 right-0 z-10 grid h-[78px] w-[78px] place-items-center overflow-hidden rounded-full border-2 bg-white shadow-[0_10px_28px_-10px_rgba(46,91,255,.7)]"
        animate={
          reduce
            ? undefined
            : { y: [0, -12, 0], scale: i === 2 ? 1.12 : 1, borderColor: i === 2 ? "#2E5BFF" : "rgba(255,255,255,0.6)" }
        }
        transition={{ y: { duration: 4.5, repeat: Infinity, ease: "easeInOut", delay: 1.2 }, scale: { duration: 0.35 }, borderColor: { duration: 0.35 } }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/hipobuy-logo.png" alt="" width={78} height={78} className="h-full w-full object-contain p-2" />
      </motion.div>

      {/* pontos: em que passo vai o balão */}
      <div className="mt-4 flex gap-1.5">
        {BALOES.map((_, n) => (
          <span key={n} className={`h-1.5 rounded-full transition-all duration-300 ${n === i ? "w-5 bg-royal" : "w-1.5 bg-line"}`} />
        ))}
      </div>
    </div>
  );
}
