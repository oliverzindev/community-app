import type { Metadata } from "next";
import Link from "next/link";
import { Clausula, LegalPage } from "@/components/LegalPage";
import { LEGAL_COMPLETO, TITULAR, campo } from "@/lib/legal";
export const metadata: Metadata = { title: "Política de privacidade" };

export default function PrivacidadePage() {
  return (
    <LegalPage title="Política de privacidade" intro="Que dados guardamos, para quê, e o que podes fazer com eles.">
      <Clausula n={1} title="Responsável pelos dados">
        <p>Para qualquer pedido sobre os teus dados, ou para saberes quem presta o serviço, escreve para {campo(TITULAR.email)}.</p>
        {LEGAL_COMPLETO && <p className="text-sm">A identificação legal do responsável está na <Link href="/termos#info-legal" className="text-brand-300 underline-offset-2 hover:underline">Informação legal</Link>.</p>}
      </Clausula>

      <Clausula n={2} title="Que dados guardamos">
        <ul className="list-disc space-y-1.5 pl-5">
          <li><strong className="text-ink">Conta:</strong> email e identificador do Google ou do Discord, se entrares por aí. Não recebemos a tua palavra-passe dessas contas.</li>
          <li><strong className="text-ink">Uso do serviço:</strong> as pesquisas que fazes (para contar o limite do plano e mostrar as tuas pesquisas recentes) e os teus favoritos.</li>
          <li><strong className="text-ink">Pagamentos do Pro:</strong> o estado da subscrição e a data de renovação. Os dados do cartão ficam só na Stripe.</li>
          <li><strong className="text-ink">Registos técnicos:</strong> endereço IP e dados do navegador nos registos do servidor, para segurança e para corrigir erros.</li>
        </ul>
      </Clausula>

      <Clausula n={3} title="Para que usamos">
        <p>Para prestar o serviço que pediste (contrato), cobrar o Pro e cumprir obrigações fiscais (obrigação legal), e manter o site seguro e evitar abusos (interesse legítimo). Não vendemos os teus dados nem fazemos publicidade personalizada.</p>
      </Clausula>

      <Clausula n={4} title="Com quem partilhamos">
        <p>Só com os serviços de que precisamos para o site funcionar:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Supabase (contas e base de dados, na UE) e Vercel (alojamento do site).</li>
          <li>Stripe (pagamentos) e o programa de faturação, para emitir as faturas.</li>
          <li>Serviços de pesquisa e tradução (JustOneAPI, Apify, Google Gemini, DeepL, MyMemory): recebem o texto da pesquisa ou do anúncio, nunca o teu nome ou email.</li>
          <li>Funções de IA e pesquisa por foto (Google Gemini): recebem os dados do anúncio ou a foto que envias. Usamos o plano gratuito do Gemini, em que a Google pode usar esse conteúdo para melhorar os seus serviços, por isso não envies fotos com dados pessoais.</li>
          <li>Google e Discord, se entrares com eles.</li>
        </ul>
        <p>Alguns destes serviços estão fora da UE. Nesses casos usam as garantias previstas no RGPD, como as cláusulas contratuais-tipo da Comissão Europeia.</p>
        <p>Quando carregas em «Comprar na HipoBuy», sais do nosso site e passas a estar sujeito à política de privacidade da HipoBuy.</p>
      </Clausula>

      <Clausula n={5} title="Durante quanto tempo">
        <p>Enquanto a tua conta existir. Se a apagares, removemos os dados da conta, das pesquisas e dos favoritos em até 30 dias. Os dados de faturação guardam-se durante o prazo exigido por lei (10 anos).</p>
      </Clausula>

      <Clausula n={6} title="Os teus direitos">
        <p>Podes pedir acesso, correção, eliminação ou cópia dos teus dados, e opor-te a certos usos, através do email de contacto. Se achares que não tratámos bem os teus dados, podes queixar-te à CNPD (cnpd.pt).</p>
        <p>Sobre cookies, vê a <Link href="/cookies" className="text-brand-300 underline-offset-2 hover:underline">Política de cookies</Link>.</p>
      </Clausula>
    </LegalPage>
  );
}
