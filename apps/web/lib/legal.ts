/**
 * Dados de quem vende o plano Pro (o titular da conta Stripe).
 * Preencher quando houver dados. Enquanto faltar algum, a "Informação legal" fica escondida (só aparece o email).
 * Os pagamentos já NÃO dependem disto (decisão dos donos, 4 dez 2026): ligam só com as chaves da Stripe.
 */
export const TITULAR = {
  nome: "Community Rep", // nome comercial; juntar o nome do titular quando chegar (ex.: "Community Rep, de Fulano")
  nif: "",
  morada: "", // morada do domicílio virtual (não a de casa)
  email: "communityreppt@gmail.com" // email de suporte (o mesmo da conta de admin); trocar pelo email profissional quando existir
};

export const LEGAL_ATUALIZADO = "3 de dezembro de 2026";
export const LEGAL_COMPLETO = Object.values(TITULAR).every((v) => v.trim().length > 0);
export const campo = (v: string) => (v.trim() ? v : "(a preencher)");

/** Regras da subscrição, usadas nos Termos e no site (uma só fonte). */
export const SUBSCRICAO = {
  preco: "19,90 €",
  periodo: "mês",
  avisoDias: 3,
  desistenciaDias: 14
};
