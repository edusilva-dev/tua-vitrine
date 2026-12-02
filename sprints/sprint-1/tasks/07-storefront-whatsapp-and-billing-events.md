# 07 — Instrumentar LP, vitrine, WhatsApp e billing

**Status:** concluída em 2026-12-02.

## Objetivo

Registrar conversão da LP, descoberta de catálogo, interesse em produto, intenção de contato e ciclo
de assinatura.

## Contexto

A LP precisa medir a conversão até o cadastro sem autocapture. A vitrine já envia métricas próprias ao
PostgreSQL e o PostHog não substitui esse caminho. Eventos de UX são client-side; assinatura nasce do
webhook Stripe para representar estado confirmado e lidar com redelivery.

## Implementação esperada

Instrumentar:

- `landing_page_viewed` — uma vez por montagem real da LP após consentimento;
- `landing_cta_clicked` — nos CTAs de cadastro do cabeçalho, hero, preços, bloco final e rodapé;
- `catalog_viewed` — uma vez por montagem da vitrine pública real;
- `product_viewed` — ao abrir detalhe do produto;
- `whatsapp_clicked` — nos quatro pontos: hero, card, detalhe e carrinho;
- `subscription_started` — após transição confirmada para plano pago/trialing/active;
- `subscription_cancelled` — após cancelamento confirmado ou agendado, com semântica explícita.

Classificar a origem da LP sem enviar URL, referrer, UTM ou texto livre. Nos cards de preço, registrar
o plano selecionado em enum próprio; `plan` continua reservado ao plano efetivo. Para WhatsApp,
capturar antes da navegação com transporte apropriado, sem aguardar/bloquear a UX.
Para Stripe, usar `event.id`/registro `StripeWebhookEvent` para impedir duplicidade. O processamento
deve informar se o webhook foi aplicado pela primeira vez antes de capturar, evitando que uma
reentrega que retornou cedo em `P2002` repita o evento. Captura server-side de billing permanece noop
em produção até a política definida no documento mestre ser aprovada e implementada.

## Arquivos/áreas afetadas

- `app/page.tsx` e um componente cliente pequeno para a instrumentação da LP
- `modules/storefront/components/storefront.tsx`
- `modules/storefront/components/product-detail.tsx`
- `modules/storefront/components/cart-sheet.tsx`
- `modules/storefront/server-page.tsx`
- `modules/billing/server/service.ts`
- `app/api/webhooks/stripe/route.ts`, apenas se necessário
- testes de storefront, analytics e billing/webhook

## Critérios de aceite

- [x] a LP registra uma visualização automática por montagem real, sem duplicar por render;
- [x] os cinco locais de CTA usam enums e preservam a navegação mesmo se analytics falhar;
- [x] evento da LP não contém URL, referrer, UTM, texto do botão ou outra propriedade livre;
- [x] preview não gera eventos de storefront;
- [x] `catalog_viewed` não substitui nem duplica o `STORE_VIEW` interno;
- [x] `whatsapp_clicked` cobre as quatro localizações com enum válido;
- [x] evento de WhatsApp não contém telefone, mensagem, nome, preço ou conteúdo do carrinho;
- [x] navegação para WhatsApp continua mesmo se analytics falhar;
- [x] reentrega do mesmo webhook não duplica assinatura;
- [x] o adaptador server-side respeita a política de habilitação/base legal aprovada;
- [x] mudança de plano/cancelamento informa plano e estado corretos;
- [x] falha de captura não faz o webhook retornar erro após a atualização ter sido aplicada;
- [x] eventos da vitrine mantêm o visitante cookieless e removem IDs internos antes do envio.

## Validação

- testes de componentes para visualização da LP e cada local de CTA;
- E2E LP → CTA → cadastro;
- E2E vitrine → produto → WhatsApp e vitrine → carrinho → WhatsApp;
- testes de integração de webhook duplicado e transições de assinatura;
- comparação amostral entre evento interno e PostHog, documentando que contagens podem divergir por
  consentimento/ad blockers;
- lint, typecheck, testes relacionados e build.

## Observações

Ad blockers e rejeição de consentimento tornam a telemetria client-side incompleta. O dashboard não
deve ser apresentado como contabilidade financeira nem substituir a fonte de billing.

## Implementação concluída

- A LP usa um componente cliente pequeno, classifica a origem em vocabulário fechado e delega os
  cinco CTAs por atributos tipados.
- A vitrine envia uma impressão do catálogo por montagem, mantém a métrica PostgreSQL independente e
  ignora o preview administrativo.
- Hero, card, detalhe e carrinho registram a intenção imediatamente antes de abrir o WhatsApp. O
  payload leva apenas localização e contagem agregada quando aplicável; o adaptador público remove
  `store_id` e `product_id` conforme a política cookieless da tarefa 05.
- O webhook cria `StripeWebhookEvent` e aplica a assinatura na mesma transação. Somente depois do
  commit ele compara o estado anterior com o confirmado e emite início, troca de plano ou
  cancelamento. Reentregas e eventos equivalentes não repetem a captura.
- O `distinct_id` de billing vem do membro responsável da loja e nunca é incluído nas propriedades.
  Em produção, esses eventos continuam em noop enquanto `POSTHOG_SERVER_ENABLED` estiver bloqueado
  pela política registrada.
- Testes de integração cobrem ativação, troca de plano, cancelamento agendado, cancelamento imediato,
  reentrega e falha do fornecedor depois do commit.
