/* eslint-disable @next/next/no-img-element -- SVG estático da marca; não precisa do otimizador de imagens. */
import { AnimatedBadge } from "./AnimatedBadge";

/** Ícone CR: monograma com a órbita azul desenhada à mão (identidade dez. 2026). */
export function LogoMark({ size = 32 }: { size?: number }) {
  return <img src="/brand/cr-icon.svg" width={size} height={size} alt="" aria-hidden="true" className="shrink-0 rounded-[28%]" />;
}

/**
 * Logótipo grande (sem fundo) para o hero: as letras sobem e descem devagar e um telemóvel,
 * um portátil e um computador dão a volta à órbita. Com movimento reduzido mostra a versão parada.
 */
export function LogoFull({ className = "", animated = true }: { className?: string; animated?: boolean }) {
  return (
    <img
      src={animated ? "/brand/cr-logo-anim.svg" : "/brand/cr-logo.svg"}
      width={660}
      height={388}
      alt="Community Rep"
      className={`h-auto w-full select-none ${className}`}
      draggable={false}
    />
  );
}

/** collapse: no menu esconde o nome entre 1024 e 1280 px, onde não cabe ao lado das ligações. */
export function Logo({ size = 32, withText = true, collapse = false, animated = false }: { size?: number; withText?: boolean; collapse?: boolean; animated?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      {animated ? <AnimatedBadge size={size} /> : <LogoMark size={size} />}
      {withText && (
        <span className={`whitespace-nowrap font-display text-[14px] font-extrabold uppercase tracking-[0.12em] text-ink ${collapse ? "hidden min-[360px]:inline lg:hidden xl:inline" : ""}`}>
          Community Rep
        </span>
      )}
    </span>
  );
}
