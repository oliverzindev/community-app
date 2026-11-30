"use client";
import { motion, useReducedMotion } from "framer-motion";
import { BRAND, MARKETPLACES } from "@community/shared";
import { IconCart, IconDiscord, IconSearch } from "./icons";

const ease = [0.22, 1, 0.36, 1] as [number, number, number, number];

/** Ilustração original (SVG) — evita fotografias de produtos com direitos de autor. */
function HeroArt() {
  return (
    <svg viewBox="0 0 460 360" className="h-auto w-full drop-shadow-[0_34px_60px_rgba(37,99,235,0.4)]" role="img" aria-label="Telemóvel com resultados de pesquisa e botão de compra">
      <defs>
        <linearGradient id="hp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2A5BD7" /><stop offset="1" stopColor="#081A38" /></linearGradient>
        <radialGradient id="hg" cx="50%" cy="38%" r="62%"><stop offset="0" stopColor="#2563EB" stopOpacity="0.6" /><stop offset="1" stopColor="#2563EB" stopOpacity="0" /></radialGradient>
        <linearGradient id="hb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3B82F6" /><stop offset="1" stopColor="#1D4ED8" /></linearGradient>
        <linearGradient id="hs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#123064" /><stop offset="1" stopColor="#0B2147" /></linearGradient>
      </defs>
      <ellipse cx="250" cy="170" rx="210" ry="165" fill="url(#hg)" />
      <g transform="rotate(-7 250 180)">
        <rect x="176" y="40" width="150" height="268" rx="30" fill="url(#hp)" stroke="#4C86F0" strokeWidth="2" />
        <rect x="188" y="58" width="126" height="232" rx="16" fill="#071936" />
        <rect x="198" y="70" width="106" height="18" rx="9" fill="#13294f" stroke="#2563EB" strokeOpacity=".5" />
        <circle cx="208" cy="79" r="3.2" fill="#60A5FA" />
        <rect x="216" y="77" width="40" height="4" rx="2" fill="#60A5FA" opacity=".45" />
        <g>
          {[[198, 98], [256, 98], [198, 168], [256, 168]].map(([x, y], i) => (
            <g key={i}>
              <rect x={x} y={y} width="50" height="62" rx="9" fill="url(#hs)" stroke="#1b3b6b" />
              <rect x={x + 6} y={y + 6} width="38" height="34" rx="6" fill="#1A3A70" />
              <rect x={x + 6} y={y + 45} width="26" height="6" rx="3" fill="#93C5FD" />
            </g>
          ))}
        </g>
        <rect x="198" y="242" width="108" height="34" rx="11" fill="#163EA8" />
        <rect x="198" y="239" width="108" height="34" rx="11" fill="url(#hb)" />
        <circle cx="240" cy="256" r="4" fill="#EFF6FF" />
        <rect x="250" y="253" width="34" height="6" rx="3" fill="#EFF6FF" />
      </g>
      {/* selos de marketplaces (glifos estilizados, não logótipos oficiais) */}
      <g><rect x="92" y="70" width="46" height="46" rx="13" fill="#0B2140" stroke="#1E4382" /><text x="104" y="101" fontSize="22" fontWeight="bold" fill="#BFDBFE">闲</text></g>
      <g><rect x="330" y="96" width="46" height="46" rx="13" fill="#0B2140" stroke="#1E4382" /><text x="341" y="126" fontSize="20" fontWeight="bold" fill="#93C5FD">微</text></g>
      <g><rect x="84" y="214" width="46" height="46" rx="13" fill="#0B2140" stroke="#1E4382" /><text x="93" y="243" fontSize="15" fontWeight="bold" fill="#93C5FD">JD</text></g>
      <text x="58" y="160" fontSize="24" fill="#60A5FA">€</text>
    </svg>
  );
}

export function Hero() {
  const reduce = useReducedMotion();
  const live = MARKETPLACES.filter((m) => m.live).map((m) => m.label);
  const soon = MARKETPLACES.filter((m) => !m.live).map((m) => m.label);
  const join = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}` : xs[0] || "");

  const floatAnim = (dy: number, d: number) =>
    reduce ? {} : { animate: { y: [0, dy, 0] }, transition: { duration: d, repeat: Infinity, ease: "easeInOut" as const } };

  return (
    <section className="relative isolate overflow-hidden rounded-[28px] border border-brand-400/20 shadow-card">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_80%_0%,rgba(59,130,246,.3),transparent_45%),linear-gradient(118deg,#06152e_0%,#0a2145_52%,#0f2d58_100%)]" />
      <div className="hero-grid absolute inset-0 -z-10" />
      <div aria-hidden className="absolute -bottom-px left-[10%] right-[10%] -z-10 h-px bg-gradient-to-r from-transparent via-brand-400/60 to-transparent" />

      <div className="relative grid items-center gap-6 px-6 py-10 sm:px-10 sm:py-12 lg:grid-cols-[1.18fr_.82fr] lg:px-14 lg:py-14">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease }}
        >
          <span className="chip border-brand-400/30 bg-brand-500/10 text-brand-200">🇵🇹 Para a comunidade lusófona</span>
          <h1 className="mt-5 max-w-2xl font-display text-[2.6rem] font-extrabold leading-[0.98] tracking-[-0.045em] text-white sm:text-6xl lg:text-[4.1rem]">
            Encontra. Compara.
            <br />
            <span className="hero-title-accent">Compra melhor.</span>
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
          <motion.div className="relative w-full" {...floatAnim(-9, 6)}>
            <HeroArt />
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
