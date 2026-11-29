// Config do Supabase. A anon key é pública por design (protegida por RLS no
// Supabase); por isso vive em variáveis NEXT_PUBLIC_*. Enquanto não estiverem
// definidas, supabaseReady é false e o login mostra "em configuração".
// A URL do projeto é pública (não é segredo), por isso fica aqui como reserva
// caso a variável de ambiente não esteja definida — evita depender do painel.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://qjuzjixvsvbnvvopsbwx.supabase.co";
// Chave publicável do Supabase (formato novo sb_publishable_*). É pública por
// design, feita para ir no bundle do navegador; a segurança é por RLS. Fica
// aqui como reserva para não depender do painel do Vercel (o Google Tradutor
// na página estava a zerar o campo). Env override continua a ter prioridade.
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_MmdtZOz1ZpOF-AI8ZesNSw_ZpDyn6-Y";
export const supabaseReady = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

// build: fallback publishable key (20261129T000000Z)
