# Community Rep — estado do projeto

> **Para o Claude numa conversa nova:** lê este ficheiro inteiro antes de mexer em nada.
> Mantém a identidade visual, as regras de segurança e as decisões abaixo. Fala em português com o
> Oliver (trata-o por "Oliver"; ele escreve em PT-BR, o site usa PT-PT). Faz `git pull` antes de começar.
>
> Última atualização: 15 de dezembro de 2026.
> ⚠️ 15 dez 2026: o .PT removeu o communityrep.pt (falta de prova dos dados do titular). Redireção para o domínio desligada em `middleware.ts` (REDIRECIONAR_PARA_DOMINIO); o site abre pela Vercel. Plano: domínio .eu.

## 1. O que é

Site para a comunidade lusófona (sobretudo Portugal) **pesquisar no Xianyu (闲鱼) em português** e
**comprar pela HipoBuy** (parceiro oficial) com o código de convite **F9WKIDYKC**.

- Site: https://www.communityrep.pt (domínio .pt comprado no dominios.pt, DNS lá: A @ 216.198.79.1 e CNAME www para o Vercel; communityrep.pt reencaminha para www). Endereço antigo https://community-app-gules-beta.vercel.app: as páginas reencaminham (308) para www.communityrep.pt no middleware; /api/* continua a responder nos dois (extensão)
- Repositório: `oliverzindev/community-app` (o Vercel publica sozinho cada push no `main`).
- Donos: o Oliver e o sócio dele (cunhado). Admins no painel: `communityreppt@gmail.com` (falta o email do sócio).

### Filtros da pesquisa (9 dez 2026)
- A API do Xianyu (JustOneAPI) só aceita palavra, página e ordem: **não filtra preço nem estado**.
  Antes os filtros corriam só no browser sobre os 10–20 produtos carregados (dava 0 ou 1 produto).
- Agora o site manda `filtro` (preço em euros, estado, lojas) para `/api/search`; o servidor
  (`runFilteredBlock` em `lib/server/search.ts`) vai buscando páginas (3 em paralelo, até 5 por pedido,
  em cache 6 h) até juntar 10 que passem. Regras partilhadas em `lib/filtro.ts`.
- Mudar filtros ou a ordem repete a pesquisa com `refiltro: true` + pesquisa em chinês assinada:
  **não gasta pesquisa do plano** (vai por `log_search_page`). Limite próprio `filtros` (40/h, 150/dia).
- Grátis com filtros: procura só nas 2 primeiras páginas da API (20 anúncios), depois convite do Pro.

## 2. Regras que não se quebram

- **Nunca** escrever chaves de API, tokens ou palavras-passe em campos, nem mostrar o conteúdo de `.env`.
  Os segredos são colados pelo próprio Oliver (Vercel, Supabase, consolas OAuth).
- **Nunca** reutilizar o código de afiliado da extensão EVO (`W10I43S7P`). Só `F9WKIDYKC`.
- Não correr `npm audit fix --force`. Não guardar variáveis secretas vazias no Vercel.
- CAPTCHAs: pedir ao Oliver. Aceitar termos/criar contas: só com autorização dele.
- Não contornar o filtro de marcas da HipoBuy ("Aviso de risco" com palavra-chave tipo "apple").
- Não desenhar nem recolorir mascotes/logótipos de outras marcas (ex.: peixe do Xianyu). O logótipo da
  HipoBuy é usado **tal como veio** (parceiro oficial), em `apps/web/public/brand/hipobuy-logo.png`.
- Antes de publicar: `npx tsc --noEmit`, `next build` e os testes E2E (secção 9) têm de passar.

## 3. Identidade visual (Ronda 2 — aprovada)

- Cores: **Carvão `#121316`** (fundo), **Azul néon `#2E5BFF`** (marca), gelo `#A9C0FF`, tinta `#F5F8FF`.
- Letra: **Archivo** (larga, wdth 112–125, pesos 800–900 nos títulos).
- Logo: monograma **CR** com uma órbita azul desenhada à mão; versão animada com objetos a orbitar
  e as letras a flutuar (`public/brand/cr-logo-anim.svg`, `components/AnimatedBadge.tsx`).
- Selo redondo a girar no topo do site (`AnimatedBadge`). Respeita "reduzir movimento".
- Textos do Hero: chip "Seu melhor site em Portugal pra achar produtos na China 🇵🇹";
  título "Busque, / compare, / compre fácil."; texto "Busque produtos no Xianyu com tradução automática,
  preços convertidos em euro e compre direto pela HipoBuy." (o painel do login/registo usa o mesmo).
- Scripts que geram logos, selos e a versão de Natal: pasta `design/` (ver `design/README.md`).
- Ficheiros entregues ao Oliver (fora do repo): kit de logos ZIP, mockup PDF, GIFs do selo
  (normal e Natal), foto do grupo de WhatsApp (normal e Natal), MP4 1080p.

## 4. Stack e código

- Monorepo: `apps/web` (Next.js 15.5 App Router + React 19 + Tailwind + framer-motion) e `packages/shared` (`@community/shared`, tipos).
- Supabase (auth + Postgres): projeto `qjuzjixvsvbnvvopsbwx`. Login por email com confirmação (PKCE,
  `/auth/callback`), **Google** e **Discord** ativos (botões só aparecem se o fornecedor estiver ligado).
  Facebook ainda não.
- Variáveis de ambiente (só os nomes): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `NEXT_PUBLIC_SITE_URL`, `JUSTONEAPI_TOKEN`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `DEEPL_KEY`,
  `MYMEMORY_EMAIL`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (botão oficial do Google; sem ela fica o login antigo via supabase.co), `APIFY_TOKEN`, `SEARCH_PROVIDER`, `FORCE_APIFY`, `NEXT_PUBLIC_API_URL`.

Ficheiros principais:

| Área | Onde |
|---|---|
| Pesquisa (página, filtros, paginação, foto; só Xianyu, sem abas de outros marketplaces desde 9 dez 2026) | `components/SearchExperience.tsx`, `Filters.tsx`, `BestShops.tsx` |
| Feed do início "Recomendados do Xianyu" (aleatório, scroll infinito) | `components/ForYouFeed.tsx`, `lib/feed-terms.ts` (60 termos em chinês), `app/api/feed` (só aceita esses termos; CDN 6 h) |
| Loja do vendedor (Pro) | `components/StoreDrawer.tsx`, `app/api/loja`, `lib/server/seller-store.ts` (Apify `pizani~goofish-seller-product-list`, ~$5/1000 produtos, cache 6 h) |
| Detalhe do produto + painel IA Pro | `components/ProductViewer.tsx`, `ProAiPanel.tsx` |
| Conta, planos, janela de bloqueio | `components/Account.tsx` (`PlanCards`, `gate()`), `PlansView.tsx`, `app/planos` |
| FAQ (`/faq`; `/FAQ`, `/suporte` reencaminham no middleware) | `app/faq/page.tsx` |
| Login/registo | `components/AuthView.tsx`, `AuthShowcase.tsx` |
| Painel de admin | `app/admin`, `components/AdminDashboard.tsx`, `app/api/admin/*` |
| Servidor: pesquisa / quota / IA | `lib/server/search.ts`, `account.ts`, `ai-product.ts` |
| Tradução | `lib/server/translate.ts` (DeepL → Gemini → MyMemory), `gemini-translate.ts` |
| Câmbio | `lib/server/exchange.ts` (taxa da HipoBuy, arredondada ao cêntimo para cima) |
| Categorias HipoBuy | `lib/hipobuy-categories.ts` (113 códigos) |
| SQL | `supabase/migrations/*` (aplicadas em produção por ordem, **exceto `20261203a_favoritos_por_conta.sql`, `20261203b_stripe_subscricao.sql` e `20261204_limites_de_uso.sql`, `20261204b_limites_so_servidor.sql`, por aplicar**: até lá os favoritos ficam no dispositivo separados por conta e sobem sozinhos quando a tabela existir) |

## 5. APIs externas

- **JustOneAPI** (pesquisa no Xianyu): ¥0,10 por chamada, 10 produtos por página da API.
- **Gemini**: tradução PT↔ZH (escreve como um comprador chinês pesquisaria) e IA do Pro.
- **HipoBuy câmbio**: `GET https://api.hipobuy.com/mall/getTransExchangeRate?sourceCurrency=CNY&tarCurrency=EUR`.
- **HipoBuy frete** (sem login): `POST https://hipobuy.com/clientapi/logistics/estimate/international2`,
  cabeçalhos `hipobuy-client-type: WEB`, `environment: WEB_H5`, `lang: pt_PT`, `currency: EUR`; corpo
  `{"categoryList":[<código>],"country":"PT","weight":<g>,"length":"","width":"","high":""}`.
  Campos úteis: `estTotalExpressCostDiscount` (preço atual), `estTotalExpressCost` (riscado), `tariff`
  (2 = Tax free, 6 = Prepaid Duty, 5 = impostos à chegada), `calcWeight`, `volumeWeight`, `isCarriable`, `rejectReason`.
  `categoryList` leva **códigos filhos** (ex.: `ELECTRONICS_CELL_PHONE`); exceções sem prefixo: `TABLET`,
  `HEALTH SUPPLEMENTS`, `TOYS_COMMON_BRAND`.

## 6. Planos (decididos pelo Oliver e pelo sócio)

| | Grátis | Pro — 19,90 €/mês (riscado 24,90 € "Preço de lançamento") |
|---|---|---|
| Pesquisas | **6 por semana** (recomeça à segunda), só texto | **10 por dia** |
| Páginas | 2 primeiras de cada pesquisa | todas, com a seguinte pré-carregada |
| Foto, filtros "Melhores lojas"/"Vendedor confiável", loja completa do vendedor | 🔒 | ✓ |
| IA (preço final + risco) | 🔒 | ✓ |
| Favoritos e histórico | sem limite | sem limite |

- Só pesquisas novas contam; mudar de página não. Ver o site e o feed é livre; abrir produto e pesquisar exige conta.
- O servidor confirma o plano (`userIsPro`, código `PRO_REQUIRED`). Admins = Pro sem limite.
- Cada página do site = 3 páginas da API = 30 produtos (6 linhas no PC, 15 no telemóvel), pedidas em paralelo.
  Os 10 primeiros aparecem logo; o resto chega por trás. O servidor devolve `hasMore` (o Xianyu mistura cartões
  que não são produtos, por isso uma página com < 10 produtos NÃO quer dizer fim) e `qSig`: as páginas seguintes
  reutilizam a mesma pesquisa em chinês da 1.ª página, assinada (HMAC) para não poder ser trocada.
- Feed do início é aleatório de propósito (não segue as pesquisas) — para levar as pessoas a pesquisar e assinar o Pro.
- **Stripe ainda não existe** — o plano muda-se à mão no painel de admin.
- Nota legal já dada: o "riscado 24,90 €" pode ser visto como desconto falso (diretiva Omnibus). Alternativa proposta: "24,90 € depois do lançamento".

## 7. IA do Pro (`/api/ia/produto?id=`)

> **Estado (3 dez 2026): DESLIGADA, aparece "Em breve".** Para não gastar com a API do Gemini. Interruptor em `lib/features.ts`: para ligar, pôr `NEXT_PUBLIC_AI_ENABLED=1` no Vercel e fazer novo deploy (e ativar faturação no Gemini, senão dá erro 429). Os testes da IA só correm com essa variável a 1.

1. Gemini lê o anúncio (título, descrição original e traduzida, vendedor) e devolve: risco (baixo/médio/alto),
   resumo, estado real, alertas, pontos positivos, **peso com embalagem**, **medidas da caixa (cm)**,
   tipo para alfândega e **categoria HipoBuy**.
2. Frete pedido à calculadora da HipoBuy com peso + medidas + categoria → **só linhas DHL e DPD (sem CTT)**,
   com preço atual, riscado, prazo, via, impostos, peso cobrado e total até casa; as recusadas aparecem riscadas com o motivo.
3. Resultado em cache 6 h por anúncio. Ainda não soma a taxa de serviço da HipoBuy.

## 8. Pendentes / ideias

- Confirmar que `APIFY_TOKEN` está no Vercel (sem ele, a loja do vendedor só mostra o link "Abrir no Xianyu").

- Stripe (pagamentos do Pro).
- Aviso no site/IA quando o produto tem marca que a HipoBuy bloqueia (precisa da lista de palavras — pedir à HipoBuy).
- Taxa de serviço da HipoBuy no total da IA.
- IA (quando for ligada): perguntar se a compra vai **com caixa ou sem caixa** antes de estimar peso e frete (decisão do Oliver, 7 dez 2026). O FAQ já descreve isto; a IA continua "Em breve".
- Alertas de achados (guardar pesquisa e avisar) — "em breve".
- SMTP próprio (Resend) antes de divulgar (o email do Supabase tem limite baixo por hora).
- Login com Facebook (exige verificação na Meta).
- Marcar o sócio como admin quando der o email.
- Segurança: rate limiting, Turnstile no registo, monitorização. (Cabeçalhos de segurança já ativos em `next.config.mjs`;
  `/_next/image` desligado — o site não usa next/image.)
- ~~Atualizar Next.js 14 → 15.5~~ feito a 7 dez 2026 (Next 15.5.29 + React 19.2.9, `overrides` na raiz para uma só versão do React).
- Markup "Final Price" ~2,5% da HipoBuy em artigos do Xianyu: à espera de mais exemplos.
- A marca Google no ecrã de login só mostra "Community Rep" depois de verificar a marca no Google Cloud.

## 9. Testes

`tests/e2e.py` (Playwright, 286 verificações). Correr com o site em `next start -p 3100`:

```bash
cd apps/web && npx next build && npx next start -p 3100 &
python3 tests/e2e.py http://localhost:3100 --mock-search
```

`install_mocks(ctx, logged=True, plan="pro"|"free", ...)` simula `/api/me`, pesquisa, feed, produto e IA.
Atenção: títulos estão em maiúsculas por CSS — comparar em minúsculas.

## 10. Como o Oliver trabalha

- Prefere ver resultados prontos e no site; pede deploy quando gosta ("pode fazer deploy").
- Mensagens para o sócio: escritas como se fossem do Oliver, tom informal PT-BR ("Mano, …").
- Usa o Chrome com a extensão Claude in Chrome para o Claude configurar Supabase/Vercel/OAuth.
  A tradução automática do Chrome parte o Supabase e o Discord — pôr `translate="no"` ou pedir "Mostrar original".


## Pagamentos (Stripe) — código pronto, desligado (3 dez 2026)
- Titular: o sócio (já tem conta Stripe e CAE certo). Dados dele em `apps/web/lib/legal.ts` (TITULAR) — enquanto vazio, Termos mostram "(a preencher)" e não há botão de assinar.
- Ligar (já não exige NIF/morada em `lib/legal.ts`, decisão dos donos a 4 dez 2026): correr a migração `20261203b_stripe_subscricao.sql`; no Vercel (colados pelo Oliver/sócio): `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO`, `SUPABASE_SERVICE_ROLE_KEY`; webhook Stripe → `/api/stripe/webhook` (eventos checkout.session.completed e customer.subscription.*).
- Na Stripe: Settings → Billing → "Send emails about upcoming renewals" ligado e "Upcoming renewal events" = 3 dias; portal do cliente ligado; URL dos Termos nas definições públicas (o Checkout exige aceitar os Termos).
- Regras: renovação automática mensal; aviso 3 dias antes (email Stripe + faixa no site); cancelar em /planos (mantém Pro até ao fim do mês pago, pode retomar); 14 dias de desistência com reembolso total só na 1.ª subscrição (manual, pelo painel da Stripe). MB WAY não serve para subscrições.

## Limites de uso (rate limit)

`lib/server/rate-limit.ts` (valores em `LIMITES`). Por hora e por dia, por conta (ou por IP na rota da extensão):
detalhe do produto 200/h e 1000/dia; títulos 150/h; páginas seguintes da pesquisa 200/h; loja do vendedor 20/h e 60/dia;
pesquisa por foto 10/h e 30/dia; `/api/xianyu-detalhe` (extensão, sem conta) 60/h e 300/dia por IP, com cache de 12 h por anúncio.
Passou o limite → 429 `RATE_LIMIT`. Conta na base de dados (`rate_hit`, migração `20261204_limites_de_uso.sql`); sem a
migração conta na memória do servidor. O `/api/feed` usa a cache de dados, por isso mudar o URL não volta a pagar.


## Ferramentas do Claude no repositório (7 dez 2026)

`.claude/settings.json` liga, no Claude Code, os plugins oficiais (o Claude Code pergunta se pode instalar ao abrir o repositório):
- **Segurança:** `claude-security` e `security-guidance` (Anthropic); `static-analysis` (Semgrep/CodeQL), `insecure-defaults`,
  `differential-review` (rever cada alteração antes do push) e `supply-chain-risk-auditor` (dependências) da Trail of Bits.
- **Design e vídeo:** `frontend-design` (Anthropic) e `remotion` (vídeos em React, para a pasta `design/` e anúncios).

Varredura Semgrep (regras abertas de JavaScript/TypeScript/segredos, 126 ficheiros): sem segredos no código e sem injeções.
Corrigido: o botão de assinar só segue para `checkout.stripe.com`/`billing.stripe.com`; a chave da cache de títulos usa sha256.
**Risco (resolvido a 7 dez):** o Next.js 14.2.35 tinha avisos de segurança graves (DoS e SSRF em Server Components/Server Actions,
RCE no otimizador de imagens — este está desligado). Resolvido com a migração para Next 15.5.29 (fica só um aviso do PostCSS interno do Next, usado no build com os nossos ficheiros).
