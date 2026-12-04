/**
 * Bloqueio do scroll da página partilhado por todas as janelas (produto, loja, conta…).
 * Conta quantas estão abertas e só volta a deixar rolar quando a última fecha, por isso
 * abrir uma janela enquanto outra fecha (ex.: produto → loja) já não deixa o site preso.
 */
let abertas = 0;

export function lockScroll(): () => void {
  if (typeof document === "undefined") return () => {};
  abertas++;
  document.body.style.overflow = "hidden";
  let solto = false;
  return () => {
    if (solto) return;
    solto = true;
    abertas = Math.max(0, abertas - 1);
    if (abertas === 0) document.body.style.overflow = "";
  };
}
