import type { Metadata } from "next";
import Link from "next/link";
import { Clausula, LegalPage } from "@/components/LegalPage";
import { LEGAL_COMPLETO, SUBSCRICAO, TITULAR, campo } from "@/lib/legal";
export const metadata: Metadata = { title: "Termos de utilização" };

export default function TermosPage() {
  const { preco, periodo, avisoDias, desistenciaDias } = SUBSCRICAO;
  return (
    <LegalPage title="Termos de utilização" intro="As regras para usar a Community Rep e para assinar o plano Pro.">
      <Clausula n={1} title="Quem somos">
        <p>
          A Community Rep é um serviço independente, feito para a comunidade que compra em marketplaces chineses. Contacto para
          dúvidas, pedidos e reclamações:{" "}
          <a href={`mailto:${TITULAR.email}`} className="text-brand-300 underline-offset-2 hover:underline">{campo(TITULAR.email)}</a>.
        </p>
        {LEGAL_COMPLETO && <p>A identificação legal de quem presta o serviço está no fim destes Termos, em «Informação legal».</p>}
      </Clausula>

      <Clausula n={2} title="O que é o serviço">
        <p>A Community Rep é uma ferramenta para pesquisar produtos em marketplaces chineses (como o Xianyu), em português, e seguir para a compra através de um agente de compras (a HipoBuy, parceira oficial).</p>
        <p>Não vendemos os produtos, não recebemos o pagamento das compras e não fazemos envios. A compra, o envio, as alfândegas e qualquer problema com o produto são tratados entre ti, o agente e o vendedor, segundo as regras deles.</p>
        <p>Os preços, as traduções, as especificações e as estimativas são aproximados e vêm de fontes de terceiros ou de tradução automática. Confirma sempre no anúncio original antes de comprar.</p>
      </Clausula>

      <Clausula n={3} title="Conta">
        <p>Para usar o site precisas de uma conta, criada com Google, Discord ou email. A conta é pessoal: não a partilhes. Tens de ter pelo menos 16 anos ou autorização de quem tem as tuas responsabilidades parentais.</p>
        <p>Podemos suspender contas usadas para abusar do serviço, por exemplo para extrair dados em massa, contornar os limites dos planos ou atacar o site.</p>
      </Clausula>

      <Clausula n={4} title="Planos">
        <p>O plano Grátis tem os limites indicados na página <Link href="/planos" className="text-brand-300 underline-offset-2 hover:underline">Planos</Link>. O plano Pro custa {preco} por {periodo}, com os impostos incluídos quando aplicáveis, e dá acesso às funções descritas nessa página. As funções marcadas «em breve» ainda não fazem parte do que pagas.</p>
        <p>Se mudarmos o preço, avisamos-te por email pelo menos 30 dias antes. O novo preço só se aplica a partir da renovação seguinte a esse prazo, e podes cancelar antes.</p>
      </Clausula>

      <Clausula n={5} title="Pagamento e renovação automática">
        <p>O pagamento é feito pela Stripe, com cartão (e Apple Pay ou Google Pay, quando disponíveis). Nós nunca vemos nem guardamos os dados do teu cartão.</p>
        <p>A subscrição <strong className="text-ink">renova-se automaticamente</strong> todos os meses, na mesma data, pelo mesmo valor, até a cancelares.</p>
        <p><strong className="text-ink">{avisoDias} dias antes de cada renovação</strong> mostramos um aviso na tua conta com a data e o valor, para poderes cancelar a tempo se quiseres. A data da próxima renovação está sempre visível na página Planos.</p>
        <p>Se um pagamento falhar, a Stripe tenta de novo durante alguns dias. Se continuar a falhar, a conta volta ao plano Grátis.</p>
      </Clausula>

      <Clausula n={6} title="Cancelar">
        <p>Podes cancelar quando quiseres, sem custos, em <Link href="/planos" className="text-brand-300 underline-offset-2 hover:underline">Planos → A tua subscrição → Cancelar assinatura</Link>.</p>
        <p>Depois de cancelares, não há mais cobranças e continuas com o Pro até ao fim do mês já pago. Nessa data a conta passa para o Grátis. Podes retomar a subscrição antes dessa data, sem pagar de novo.</p>
      </Clausula>

      <Clausula n={7} title={`Direito de desistência (${desistenciaDias} dias)`}>
        <p>Na tua primeira subscrição do Pro tens {desistenciaDias} dias, a contar do pagamento, para desistir sem dar motivo. Devolvemos o valor total pago, pelo mesmo meio de pagamento, até 14 dias depois do teu pedido.</p>
        <p>Para desistir, cancela a subscrição no site e envia-nos um email a pedir o reembolso, ou usa o formulário de desistência abaixo. Esta regra vale para a primeira subscrição de cada pessoa. Nas renovações seguintes aplica-se o cancelamento da cláusula 6.</p>
        <details className="rounded-lg border border-line p-4 text-sm">
          <summary className="cursor-pointer font-semibold text-ink">Formulário de desistência</summary>
          <p className="mt-2">Para: {campo(TITULAR.nome)}, {campo(TITULAR.email)}</p>
          <p>Comunico que desisto do contrato de subscrição do plano Pro da Community Rep.</p>
          <p>Data do pagamento: ____ · Nome: ____ · Email da conta: ____ · Data: ____</p>
        </details>
      </Clausula>

      <Clausula n={8} title="Disponibilidade e limitação de responsabilidade">
        <p>O site depende de serviços de terceiros (marketplaces, tradução, agente de compras), que podem falhar ou mudar. Fazemos o possível para manter tudo a funcionar, mas não garantimos que o serviço esteja sempre disponível ou sem erros.</p>
        <p>Não somos responsáveis por compras feitas a vendedores ou agentes, pela qualidade, autenticidade ou entrega dos produtos, nem por decisões tomadas com base em estimativas do site. Nada nestes termos limita os direitos que a lei te dá como consumidor.</p>
      </Clausula>

      <Clausula n={9} title="Reclamações e litígios">
        <p>Fala connosco primeiro pelo email de contacto: respondemos o mais depressa possível.</p>
        <p>
          Podes também usar o{" "}
          <a href="https://www.livroreclamacoes.pt" target="_blank" rel="noopener noreferrer" className="text-brand-300 underline-offset-2 hover:underline">Livro de Reclamações Eletrónico</a>{" "}
          ou recorrer a uma entidade de resolução alternativa de litígios de consumo, como o CICAP (Centro de Informação de Consumo e Arbitragem do Porto), em cicap.pt. A lista completa está no Portal do Consumidor (consumidor.gov.pt).
        </p>
        <p>Estes termos regem-se pela lei portuguesa.</p>
      </Clausula>

      <Clausula n={10} title="Alterações a estes termos">
        <p>Se mudarmos estes termos de forma importante, avisamos-te por email ou no site antes de a mudança entrar em vigor.</p>
      </Clausula>
      {LEGAL_COMPLETO && (
      <section id="info-legal" aria-labelledby="info-legal-t" className="scroll-mt-24 border-t border-line pt-5 text-xs leading-relaxed text-faint">
        <h2 id="info-legal-t" className="font-semibold text-muted">Informação legal</h2>
        <p className="mt-1">
          Prestador do serviço: {campo(TITULAR.nome)} · NIF {campo(TITULAR.nif)} · {campo(TITULAR.morada)} · {campo(TITULAR.email)}
        </p>
      </section>
      )}
    </LegalPage>
  );
}
