// Config do Supabase. A anon key é pública por design (protegida por RLS no
// Supabase); por isso vive em variáveis NEXT_PUBLIC_*. Enquanto não estiverem
// definidas, supabaseReady é false e o login mostra "em configuração".
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
export const supabaseReady = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

// build: ativar Supabase env (20261129T020252Z)
