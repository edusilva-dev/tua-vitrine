# Perfil da loja

O perfil reúne os dados da loja física e está disponível em todos os planos. Os campos ficam em
`Store`; opções, normalização e regras de exibição estão em `modules/stores/profile.ts`.

| Campo | Cadastro | Vitrine pública |
| --- | --- | --- |
| Segmento | obrigatório, lista fixa | não aparece |
| Cidade e estado | obrigatórios | aparecem |
| Bairro | opcional, nas configurações | aparece |
| Rua e número | opcional, nas configurações | somente com `showFullAddress` |
| Horário e Instagram | opcionais, nas configurações | aparecem |
| Catálogo de lojas (`directoryOptIn`) | desligado, nas configurações | não aparece |

- Lojas criadas antes desses campos continuam funcionando e podem salvar as configurações sem
  preenchê-los. Ao informar cidade, estado, bairro ou rua, cidade e estado passam a ser exigidos.
- `withPublicAddress` remove rua e número no servidor quando o lojista não autorizou a exibição.
  Toda saída pública da loja, inclusive a prévia, deve passar por essa função.
- `directoryOptIn` registra a autorização para um catálogo de lojas que ainda não existe. Ele exige
  segmento, cidade e estado. Nenhuma loja deve ser listada sem essa autorização.
- A cidade é texto livre. Ao agrupar lojas, compare cidade normalizada (sem acentos e maiúsculas)
  junto do estado.
- O Instagram aceita `@usuario` ou o link do perfil e guarda só o usuário.

Rotas novas de primeiro nível em `app/` precisam entrar em `reservedSlugs`; um teste unitário falha
quando alguma fica de fora.
