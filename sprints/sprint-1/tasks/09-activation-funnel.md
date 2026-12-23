# 09 — Criar Activation Funnel

## Estado

Parcialmente concluída em 3 de dezembro de 2026. Os funis oficiais de conversão da LP e onboarding
foram criados com filtro de produção. A ativação por loja permanece bloqueada porque a política
cookieless remove a chave da loja dos eventos públicos.

## Objetivo

Criar e validar três funis complementares: conversão da LP, onboarding do lojista e ativação da loja
até o primeiro clique no WhatsApp.

## Contexto

Os insights só devem ser criados após os eventos reais aparecerem com propriedades corretas. A conta
pertence a uma pessoa; o contato final é feito por um visitante anônimo. Como grupos não são aplicados
retroativamente a eventos anteriores à loja, unir toda a jornada em um único funil distorceria os
dados.

## Implementação esperada

- criar **Landing Conversion Funnel — Sprint 1**, agregado por pessoa, com `landing_page_viewed` →
  `landing_cta_clicked` → `account_created` e a limitação de consentimento documentada;
- criar **Merchant Onboarding Funnel — Sprint 1**, agregado por pessoa, com `account_created` →
  `store_created` → primeiro `product_created` → `store_published`;
- criar **Store Activation Funnel — Sprint 1**, agregado por loja, com `store_created` → primeiro
  `product_created` → `store_published` → `catalog_viewed` → `whatsapp_clicked`;
- usar a janela de 14 dias definida no documento mestre;
- no funil de loja, agregar por grupo `store`;
- se Group Analytics não estiver disponível, criar e validar uma consulta HogQL que agregue a
  sequência por `store_id`; breakdown/filtro por propriedade não é fallback válido;
- filtrar `environment = production` na versão oficial;
- configurar visualização de conversão geral e relativa;
- adicionar breakdowns úteis por plano/origem;
- executar um fluxo canônico em ambiente não produtivo e conferir a sequência;
- registrar owner, descrição, data e link de cada insight em local não sensível;
- documentar limitações de consentimento, ad blockers e eventos server/client.

## Arquivos/áreas afetadas

- projeto PostHog (insight/funnel)
- este arquivo e/ou documento mestre para link e evidência
- nenhum código de produto, salvo correção de instrumentação descoberta e revisada separadamente

## Critérios de aceite

- [x] funil da LP contém os três passos definidos, agrega por pessoa e declara sua cobertura parcial;
- [x] funil do lojista contém os quatro passos definidos e agrega por pessoa;
- [ ] funil da loja contém os cinco passos definidos e agrega por loja;
- [x] janela de conversão de 14 dias;
- [x] ambiente de produção filtrado nos insights oficiais existentes;
- [x] unidade de agregação de cada funil está documentada;
- [ ] fallback, se usado, é HogQL agregado por `store_id` e foi validado contra coorte conhecida;
- [x] breakdown por plano funciona na validação não produtiva do onboarding;
- [ ] fluxo canônico aparece em ordem e sem duplicidade indevida;
- [ ] drop-offs podem ser abertos para eventos/replays consentidos;
- [x] descrições explicam aquisição, onboarding, ativação e por que os funis não foram unidos.

## Validação

- abrir a LP, aceitar analytics, clicar em CTA e criar uma conta/loja sintética em staging;
- conferir timestamps, pessoa, grupo, propriedades e contagem em cada passo;
- repetir um passo e confirmar que o funil não infla a unidade agregada;
- se usar HogQL, comparar o resultado com uma contagem manual por `store_id`;
- testar filtro por plano e origem;
- registrar capturas/evidências sem dados pessoais.

## Observações

Não incluir assinatura como requisito de ativação neste sprint. Conversão comercial pode virar um
segundo funil após a qualidade dos dados ser comprovada.

## Evidências e configuração aplicada

Responsável: fundador do projeto. Data de criação dos insights oficiais: 3 de dezembro de 2026.

- [Landing Conversion Funnel — Sprint 1](https://us.posthog.com/project/710815/insights/d62hqKNg):
  pessoa, 14 dias, ordem sequencial, filtro `environment = production`, breakdown `source` com
  atribuição no primeiro passo. Em produção havia uma visualização da LP e nenhum CTA convertido na
  janela consultada.
- [Merchant Onboarding Funnel — Sprint 1](https://us.posthog.com/project/710815/insights/O51XbjGV):
  pessoa, 14 dias, ordem sequencial, filtro `environment = production`, primeiro produto filtrado por
  `is_first_product = true` e breakdown `signup_plan`. O insight não possuía dados porque os eventos
  administrativos server-side continuam desabilitados em produção.
- [Landing Conversion Funnel — Sprint 1 (staging validation)](https://us.posthog.com/project/710815/insights/jfzM5Gkh):
  mesma definição com filtro de staging. A coorte observada continha duas pessoas em
  `landing_page_viewed`, duas em `landing_cta_clicked` e nenhuma em `account_created`; o tempo mediano
  até o CTA foi de 11 segundos.
- [Merchant Onboarding Funnel — Sprint 1 (dev validation)](https://us.posthog.com/project/710815/insights/zI7e7bXe):
  coorte sintética conhecida com quatro contas, uma loja criada, um primeiro produto e uma loja
  publicada. O resultado confirma 25% de conversão geral e uma unidade por pessoa nas três etapas
  finais.
- [Store Activation Funnel — Sprint 1 (dev validation)](https://us.posthog.com/project/710815/insights/3KuO71Fo):
  evidência sintética legada de uma loja percorrendo os cinco passos, criada antes da remoção de
  `store_id` e grupo dos eventos públicos. A descrição do insight foi atualizada para impedir que
  essa coorte seja confundida com a política atual.

Os insights usam a visualização por etapas, adequada para observar conversão geral e queda relativa
entre passos. Tendência de conversão e tempo até converter continuam disponíveis como visualizações
alternativas no PostHog.

## Bloqueios confirmados

O funil da LP mede de forma confiável `landing_page_viewed` → `landing_cta_clicked`. O terceiro passo
só existe quando a pessoa aceita analytics no fluxo de cadastro; coleta pública automática e
cookieless não autoriza identificação no painel. Ad blockers e troca de dispositivo também reduzem a
cobertura.

O funil oficial de onboarding está pronto, mas fica vazio enquanto os eventos server-side forem
desabilitados em produção. A validação de desenvolvimento confirma a sequência e o breakdown, sem
autorizar a mudança da política de produção.

O funil de ativação por loja não foi criado como insight oficial. `catalog_viewed` e
`whatsapp_clicked` atuais não carregam `store_id` nem grupo `store`; portanto, nem Group Analytics nem
HogQL conseguem reconciliar esses passos com segurança. Breakdown por propriedade não mudaria a
unidade de agregação e não é aceito como substituto. A conclusão depende de uma nova decisão de
privacidade que autorize uma chave pseudônima de loja nos eventos públicos, seguida de nova validação
com coorte conhecida.
