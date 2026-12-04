import type { Metadata } from "next";
import { Clausula, LegalPage } from "@/components/LegalPage";
export const metadata: Metadata = { title: "Política de cookies" };

const COOKIES: [string, string, string][] = [
  ["sb-…-auth-token", "Mantém a tua sessão iniciada (Supabase).", "Até saíres ou a sessão expirar"],
  ["Armazenamento local do navegador", "Guarda o histórico de pesquisas da tua conta e preferências do site neste dispositivo.", "Até limpares os dados do navegador"],
  ["Cookies da Stripe", "Só na página de pagamento da Stripe: segurança e prevenção de fraude.", "Definido pela Stripe"],
  ["YouTube (modo de privacidade)", "Só se carregares no play de um vídeo nos Guias. Usamos o youtube-nocookie, sem cookies de publicidade.", "Definido pelo YouTube"]
];

export default function CookiesPage() {
  return (
    <LegalPage title="Política de cookies" intro="Usamos só o necessário para o site funcionar. Nada de publicidade nem de rastreio.">
      <Clausula n={1} title="O que usamos">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="text-ink">
              <tr className="border-b border-line">
                <th className="py-2 pr-4 font-semibold">Nome</th>
                <th className="py-2 pr-4 font-semibold">Para quê</th>
                <th className="py-2 font-semibold">Duração</th>
              </tr>
            </thead>
            <tbody>
              {COOKIES.map(([n, p, d]) => (
                <tr key={n} className="border-b border-line/60 align-top">
                  <td className="py-2.5 pr-4 text-ink">{n}</td>
                  <td className="py-2.5 pr-4">{p}</td>
                  <td className="py-2.5">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Clausula>
      <Clausula n={2} title="Porque não pedimos consentimento">
        <p>Todos estes cookies são estritamente necessários: sem eles não consegues entrar na conta nem pagar. A lei não exige consentimento para este tipo de cookies. Se um dia juntarmos cookies de estatística ou de publicidade, pedimos-te autorização antes.</p>
      </Clausula>
      <Clausula n={3} title="Como apagar">
        <p>Podes apagar os cookies e o armazenamento local nas definições do teu navegador. Se o fizeres, terás de entrar de novo na conta.</p>
      </Clausula>
    </LegalPage>
  );
}
