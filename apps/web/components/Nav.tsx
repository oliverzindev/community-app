"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BRAND } from "@community/shared";
import { Logo } from "./Logo";
import { IconHome, IconSearch, IconHeart, IconHistory, IconBook, IconDiscord, IconCart, IconPlans } from "./icons";
import { AccountButton } from "./AccountButton";
import { Notifications } from "./Notifications";

const NAV = [
  { href: "/", label: "Início", icon: IconHome },
  { href: "/pesquisa", label: "Pesquisar", icon: IconSearch },
  { href: "/favoritos", label: "Favoritos", icon: IconHeart },
  { href: "/historico", label: "Histórico", icon: IconHistory },
  { href: "/planos", label: "Planos", icon: IconPlans },
  { href: "/guias", label: "Guias", icon: IconBook },
  { href: "/faq", label: "FAQ", icon: IconBook }
];

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href);
}

export function Nav() {
  const path = usePathname();
  // mesma largura do conteúdo: Início, Pesquisar e Admin usam a grelha larga
  const largo = path === "/" || path.startsWith("/pesquisa") || path.startsWith("/admin");
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // fecha o menu móvel ao mudar de página
  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-xl transition-colors duration-300 ${
        scrolled ? "border-line/80 bg-[#0B0C0F]/90" : "border-transparent bg-navy/60"
      }`}
    >
      <div className={`container-app flex h-16 items-center justify-between gap-3 ${largo ? "container-wide" : ""}`}>
        <Link href="/" aria-label="Community Rep, início" className="rounded-xl">
          <Logo collapse animated size={46} />
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => {
            const active = isActive(path, n.href);
            const Icon = n.icon;
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors xl:px-3 ${
                  active ? "text-white" : "text-muted hover:text-white"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="pointer-events-none absolute inset-x-2 -bottom-0.5 h-[9px] bg-[url('/brand/marker-underline.svg')] bg-[length:100%_100%] bg-no-repeat"
                    transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <Icon size={16} /> {n.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <a href={BRAND.links.discord} target="_blank" rel="noopener noreferrer" aria-label="Discord" className="btn btn-ghost hidden px-3 sm:inline-flex">
            <IconDiscord size={16} /> <span className="hidden 2xl:inline">Discord</span>
          </a>
          <a href={BRAND.links.hipobuyInvite} target="_blank" rel="noopener noreferrer" className="btn btn-primary hidden sm:inline-flex">
            <IconCart size={16} /> <span className="hidden md:inline lg:hidden 2xl:inline">Criar conta na HipoBuy</span><span className="hidden lg:inline 2xl:hidden">HipoBuy</span>
          </a>
          <Notifications />
          <AccountButton />
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="menu-movel"
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface2/60 text-ink lg:hidden"
          >
            <span className="relative block h-3.5 w-[18px]">
              <span className={`absolute left-0 top-0 h-0.5 w-full rounded bg-current transition-transform duration-200 ${open ? "translate-y-[6px] rotate-45" : ""}`} />
              <span className={`absolute left-0 top-[6px] h-0.5 w-full rounded bg-current transition-opacity duration-200 ${open ? "opacity-0" : ""}`} />
              <span className={`absolute left-0 top-3 h-0.5 w-full rounded bg-current transition-transform duration-200 ${open ? "-translate-y-[6px] -rotate-45" : ""}`} />
            </span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            id="menu-movel"
            aria-label="Menu"
            initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, height: "auto" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-line/70 bg-navy/95 lg:hidden"
          >
            <ul className="container-app grid gap-1 py-3">
              {NAV.map((n) => {
                const active = isActive(path, n.href);
                const Icon = n.icon;
                return (
                  <li key={n.href}>
                    <Link
                      href={n.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium ${
                        active ? "bg-brand-500/15 text-white" : "text-muted hover:bg-surface2/60 hover:text-white"
                      }`}
                    >
                      <Icon size={18} /> {n.label}
                    </Link>
                  </li>
                );
              })}
              <li className="mt-2 grid grid-cols-2 gap-2 sm:hidden">
                <a href={BRAND.links.hipobuyInvite} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                  <IconCart size={16} /> HipoBuy
                </a>
                <a href={BRAND.links.discord} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
                  <IconDiscord size={16} /> Discord
                </a>
              </li>
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
