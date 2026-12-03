# 08 — Habilitar Session Replay e validar privacy masking

## Estado

Implementação concluída no repositório em 2 de dezembro de 2026. Rollout em produção bloqueado até a
auditoria manual no projeto PostHog não produtivo.

## Objetivo

Disponibilizar replay consentido para diagnóstico de UX, aplicar mascaramento conservador e aprovar a
segurança das gravações antes da produção.

## Contexto

Replay reconstrói a interface e pode revelar dados sensíveis mesmo sem eventos customizados. A tarefa
05 já estabelece o consentimento do browser; esta tarefa conecta replay a esse controle, classifica
as telas e executa uma auditoria bloqueante.

## Implementação esperada

- habilitar replay primeiro no projeto PostHog não produtivo;
- iniciar gravação somente quando analytics estiver autorizado;
- configurar `maskAllInputs: true` e mascaramento de texto por padrão;
- aplicar `ph-no-capture` em auth, suporte, feedback, billing, dados pessoais e conteúdo livre;
- liberar texto apenas em elementos estáticos classificados como seguros;
- desabilitar captura de console, rede, bodies, headers e canvas;
- remover query string e fragmentos das URLs de replay;
- impedir gravação em preview;
- associar replay a usuário apenas no admin autenticado e a grupo de loja quando disponível;
- definir amostragem inicial baixa e ajustável, retenção e responsáveis de acesso;
- auditar eventos e replays com dados sentinela em todos os fluxos críticos.

## Arquivos/áreas afetadas

- `instrumentation-client.ts`
- provider/módulo de consentimento e observability
- layouts e marcadores de rota necessários
- telas de auth, onboarding, settings, support, feedback e billing
- componentes de storefront e carrinho
- testes unitários e E2E de replay/privacidade
- configuração de replay, retenção e permissões no PostHog

## Critérios de aceite

- [x] replay só inicia após consentimento aceito;
- [x] rejeição ou revogação impede novos snapshots;
- [x] inputs e textos ficam mascarados por padrão;
- [x] URLs não exibem query string, hash, token ou `session_id`;
- [x] console e tráfego de rede não são capturados;
- [x] auth, billing, suporte, feedback e preview não vazam conteúdo por configuração;
- [x] sem token/consentimento, nenhum snapshot é enviado;
- [x] acesso, amostragem e retenção estão documentados;
- [ ] um replay de teste pode ser localizado por evento consentido;
- [ ] nenhum dado proibido aparece em payload ou replay.

## Validação

- gravar sessões sintéticas em desktop e 390 px;
- preencher valores falsos exclusivos em e-mail, senha, telefone, nome, suporte, produto e busca e
  procurar por eles no replay;
- navegar com query params sentinela e confirmar redaction;
- verificar requests de ingestão antes/depois do consentimento e após revogação;
- assistir replays de cadastro, login, onboarding, produtos, settings, suporte, billing, vitrine e
  carrinho;
- lint, typecheck, testes e build.

## Observações

Começar com máscara máxima é intencional. Conteúdo só pode ser liberado seletivamente depois de ser
classificado como público/seguro. Qualquer dado proibido visível bloqueia o rollout.

## Evidências da implementação

- o SDK permanece com replay desligado no bootstrap e só chama `startSessionRecording` no painel,
  após consentimento aceito, em desenvolvimento ou staging;
- revogação, navegação pública e `/admin/preview` chamam `stopSessionRecording` de forma idempotente;
- `maskAllInputs`, `maskTextSelector: "*"` e seleção mascarada aplicam a política conservadora;
- query e hash são removidos por `get_current_url` e `maskCapturedNetworkRequestFn`;
- console, performance de rede, headers, bodies, canvas, JSON-LD e iframe cross-origin ficam
  explicitamente desligados;
- atributos com texto livre e imagens são removidos antes do envio; URLs em `style` são apagadas;
- auth, onboarding, billing, suporte, feedback, settings, estado sem loja e upload de arquivo recebem
  bloqueio adicional com `ph-no-capture`;
- a versão do consentimento foi incrementada para solicitar nova decisão após a mudança material;
- produção permanece bloqueada no código até a conclusão dos dois critérios manuais pendentes.
