/**
 * Interruptores de funcionalidades.
 * IA do produto (preço final + análise): desligada até haver orçamento para a API do Gemini.
 * Para ligar: NEXT_PUBLIC_AI_ENABLED=1 no Vercel e novo deploy.
 */
export const AI_ENABLED = process.env.NEXT_PUBLIC_AI_ENABLED === "1";
