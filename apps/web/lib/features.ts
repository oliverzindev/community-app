/**
 * Interruptores de funcionalidades.
 * IA do produto (preço final + análise): ligada, no plano GRÁTIS do Gemini (cerca de 500 pedidos por dia
 * no Flash Lite), só para o Pro, com cache por anúncio e limite por pessoa.
 * Para desligar: NEXT_PUBLIC_AI_ENABLED=0 no Vercel e novo deploy.
 */
export const AI_ENABLED = process.env.NEXT_PUBLIC_AI_ENABLED !== "0";
