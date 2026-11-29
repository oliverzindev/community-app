// Config do Supabase. A anon key é pública por design (protegida por RLS no
// Supabase); por isso vive em variáveis NEXT_PUBLIC_*. Enquanto não estiverem
// definidas, supabaseReady é false e o login mostra "em configuração".
// A URL do projeto é pública (não é segredo), por isso fica aqui como reserva
// caso a variável de ambiente não esteja definida — evita depender do painel.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://qjuzjixvsvbnvvopsbwx.supabase.co";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
export const supabaseReady = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

// build: ativar Supabase env (20261129T020252Z)
