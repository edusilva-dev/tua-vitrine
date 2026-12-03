# Privacidade das métricas de produto

## Escopo atual

O PostHog recebe somente eventos enumerados em
`modules/observability/contracts/events.ts`. Payloads livres, nomes, e-mails, telefones, mensagens,
buscas e nomes de produtos ficam fora do contrato. Autocapture e pageview automático estão
desativados.

Na landing page e na vitrine pública, o navegador captura automaticamente em `cookieless_mode:
"always"`, com `person_profiles: "never"`. O SDK não usa cookies, localStorage ou sessionStorage, e o
IP é removido pelo PostHog antes do enriquecimento. O adaptador do navegador também remove
`store_id` e `product_id` antes do envio. Identificação e grupos não são executados no browser.

No painel, a preferência usa estado versionado (`unknown`, `accepted` ou `rejected`) no armazenamento
local. Eventos com superfície administrativa só são enviados em `accepted`; landing page e storefront
continuam agregadas independentemente dessa escolha. O aceite e a revogação passam a valer sem reload.

## Session Replay

O replay é exclusivo do painel administrativo, exige preferência `accepted` e começa somente em
`development` e `staging` durante a auditoria inicial. Landing page, vitrine pública, autenticação,
`/admin/preview` e produção não iniciam gravação. Revogar a preferência ou sair do painel encerra a
gravação imediatamente.

A configuração local prevalece sobre opções remotas menos restritivas:

- todo texto e todo input, inclusive `select`, ficam mascarados;
- atributos que podem conter conteúdo livre e imagens são removidos; URLs em estilos são removidas;
- query string e fragmento são retirados da URL atual e das entradas do replay;
- console, headers, bodies, performance de rede, canvas, iframes cross-origin e JSON-LD ficam
  desativados;
- `ph-no-capture` bloqueia auth, onboarding, suporte, feedback, billing, configurações pessoais,
  estado administrativo sem loja e inputs de arquivo;
- nenhum conteúdo é liberado com `ph-no-mask` nesta fase.

O projeto PostHog não produtivo deve começar com amostragem de 10% e duração mínima de cinco segundos.
Esses controles remotos reduzem volume, mas não substituem o gate local de consentimento. Antes de
produção, uma auditoria manual com dados sentinela precisa confirmar que texto, atributos, URLs e áreas
bloqueadas não aparecem nos payloads nem no player.

## Servidor

Não há base aprovada nem preferência consultável por webhooks e rotinas administrativas. Por isso,
`POSTHOG_SERVER_ENABLED` continua `false` em produção, independentemente da presença das credenciais.
Ativar eventos server-side exige uma decisão registrada:

- por consentimento: persistir a escolha vinculada ao usuário ou à loja e consultá-la em todo produtor
  de eventos, inclusive webhooks, com falha fechada para analytics;
- por legítimo interesse: registrar avaliação, finalidade, minimização, retenção e oposição, e aplicar
  a oposição também no servidor.

Essa decisão deve ser revisada pela pessoa responsável pelo produto antes de qualquer alteração no
gate de produção em `lib/server/env.ts`.

## Retenção e acesso

- eventos do navegador: até 90 dias;
- session replay: até 30 dias, somente em ambiente não produtivo durante a auditoria;
- revisão de membros e retenção do projeto: mensal, pela pessoa administradora do produto;
- acesso: somente responsáveis por produto e engenharia;
- solicitações: `suporte@usetuavitrine.com.br`.

Eventos públicos do navegador não contêm identificadores internos nem perfis. No painel consentido, o
ID interno da pessoa e o grupo técnico da loja associam eventos e replay sem enviar nome, e-mail,
telefone, slug ou conteúdo livre. Solicitações sobre coleta e retenção são registradas e respondidas
pelo suporte. Nenhum conteúdo livre deve ser usado para localizar ou enriquecer perfis.

## Limites

Esses controles técnicos não são uma declaração de conformidade legal. Textos, base aplicável,
retenção efetiva e processo de atendimento precisam de revisão periódica. A captura server-side em
produção permanece desativada enquanto essa revisão não for concluída.
