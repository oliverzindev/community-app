/**
 * Dados de quem vende o plano Pro (o titular da conta Stripe).
 * PREENCHER antes de ligar os pagamentos. Enquanto faltar algum, as páginas legais
 * mostram "(a preencher)" e o botão de assinar fica desligado.
 */
export const TITULAR = {
  nome: "", // nome completo ou nome comercial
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
