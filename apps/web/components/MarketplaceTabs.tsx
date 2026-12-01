"use client";
import { motion, useReducedMotion } from "framer-motion";
import { MARKETPLACES, type MarketplaceId } from "@community/shared";
import { MarketLogo } from "./MarketLogo";

export function MarketplaceTabs({
  value,
  onChange
}: {
  value: MarketplaceId | "all";
  onChange: (v: MarketplaceId | "all") => void;
}) {
  const reduce = useReducedMotion();
  const pill = (
    <motion.span
      layoutId="market-active"
      className="absolute inset-0 -z-10 rounded-xl border border-brand-500 bg-brand-600/20 shadow-[0_6px_18px_-8px_rgba(46,91,255,.7)]"
      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
    />
  );
  const base = "relative isolate flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors";

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Marketplace">
      <button
        type="button"
        onClick={() => onChange("all")}
        aria-pressed={value === "all"}
        className={`${base} ${value === "all" ? "border-transparent text-white" : "border-line bg-surface2/50 text-muted hover:text-white"}`}
      >
        {value === "all" && pill}
        <span className="grid h-5 w-5 place-items-center rounded-md bg-brand-600/30 text-[11px]" aria-hidden>▦</span> Todos
      </button>
      {MARKETPLACES.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => m.live && onChange(m.id)}
          disabled={!m.live}
          aria-pressed={value === m.id}
          title={m.note}
          className={`${base} ${value === m.id ? "border-transparent text-white" : "border-line bg-surface2/50 text-muted"} ${
            m.live ? "hover:text-white" : "cursor-not-allowed opacity-50"
          }`}
        >
          {value === m.id && pill}
          <MarketLogo id={m.id} size={20} /> {m.label}
          {!m.live && <span className="rounded-full bg-navy/60 px-1.5 py-0.5 text-[10px] font-medium text-faint">em breve</span>}
        </button>
      ))}
    </div>
  );
}
