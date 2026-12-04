/**
 * Só aceita caminhos deste site para voltar depois do login (?next=).
 * Recusa "//outro.site", "/\outro.site" (o browser trata "\" como "/") e caracteres de controlo.
 */
export function caminhoSeguro(n: string | null | undefined): string {
  const v = n || "/";
  if (!v.startsWith("/") || v.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(v)) return "/";
  return v;
}
