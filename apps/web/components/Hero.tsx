"use client";
import { motion, useReducedMotion } from "framer-motion";
import { BRAND, MARKETPLACES } from "@community/shared";
import { IconCart, IconDiscord, IconSearch } from "./icons";
import { LogoFull } from "./Logo";

const ease = [0.22, 1, 0.36, 1] as [number, number, number, number];

export function Hero() {
  const reduce = useReducedMotion();
  const live = MARKETPLACES.filter((m) => m.live).map((m) => m.label);
  const soon = MARKETPLACES.filter((m) => !m.live).map((m) => m.label);
  const join = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}` : xs[0] || "");

  const floatAnim = (dy: number, d: number) =>
    reduce ? {} : { animate: { y: [0, dy, 0] }, transition: { duration: d, repeat: Infinity, ease: "easeInOut" as const } };

  return (
    <section className="relative isolate overflow-hidden rounded-[28px] border border-line shadow-card">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_50%_70%_at_76%_46%,#1A2450_0%,transparent_70%),linear-gradient(118deg,#0B0C0F_0%,#121316_60%,#15171C_100%)]" />
      <div className="hero-grid absolute inset-0 -z-10" />
      <div aria-hidden className="absolute -bottom-px left-[10%] right-[10%] -z-10 h-px bg-gradient-to-r from-transparent via-royal to-transparent" />

      <div className="relative grid items-center gap-6 px-6 py-10 sm:px-10 sm:py-12 lg:grid-cols-[1.18fr_.82fr] lg:px-14 lg:py-14">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease }}
        >
          <span className="chip border-royal/40 bg-royal/10 text-brand-300">🇵🇹 Para a comunidade lusófona</span>
          <h1 className="mt-5 max-w-3xl font-display text-[2rem] font-black uppercase leading-[0.95] tracking-[-0.01em] text-white min-[400px]:text-[2.2rem] sm:text-[3.2rem] lg:text-[3.3rem] xl:text-[3.7rem]">
            Achados
            <br />
            da China,
            <br />
            em português.
          </h1>
          <p className="mt-5 max-w-xl text-pretty text-[15px] leading-7 text-muted sm:text-lg sm:leading-8">
            Pesquisa produtos no {join(live)} com tradução automática, conversão de preços para euros e compra através da
            HipoBuy.{soon.length > 0 && ` ${join(soon)} chegam em breve.`}
          </p>
          <div className="mt-7 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
            <a href="#pesquisar" className="btn btn-primary col-span-2 px-5 py-3">
              <IconSearch size={17} /> Pesquisar agora
            </a>
            <a href={BRAND.links.hipobuyInvite} target="_blank" rel="noopener noreferrer" className="btn btn-glass px-4 py-3">
              <IconCart size={17} /> <span className="sm:hidden">HipoBuy</span><span className="hidden sm:inline">Criar conta na HipoBuy</span>
            </a>
            <a href={BRAND.links.discord} target="_blank" rel="noopener noreferrer" className="btn btn-glass px-4 py-3">
              <IconDiscord size={17} /> Discord
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-faint">
            <li className="inline-flex items-center gap-2"><span className="status-dot" /> {join(live)} ativo</li>
            <li>Preços em euros (câmbio BCE)</li>
            <li>Compra com o convite da comunidade</li>
          </ul>
        </motion.div>

        <motion.div
          className="relative mx-auto flex w-full max-w-[470px] items-center justify-center"
          initial={reduce ? false : { opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.1, ease }}
        >
          <motion.div className="relative w-full py-4 sm:py-10" {...floatAnim(-9, 6)}>
            <LogoFull className="drop-shadow-[0_30px_60px_rgba(46,91,255,0.35)]" />
          </motion.div>
          <motion.div className="hero-float absolute -left-2 top-[4%] hidden sm:flex" {...floatAnim(-7, 4.8)}>
            <span className="hero-float-icon" aria-hidden>文</span>
            <span><strong>Tradução automática</strong><small>Escreves em português</small></span>
          </motion.div>
          <motion.div className="hero-float absolute bottom-[12%] right-0 hidden sm:flex" {...floatAnim(8, 5.4)}>
            <span className="hero-float-icon" aria-hidden>€</span>
            <span><strong>Preço em euros</strong><small>Convertido do yuan</small></span>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
