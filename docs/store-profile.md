# Perfil da loja

O perfil reúne os dados da loja física e está disponível em todos os planos. Os campos ficam em
`Store`; opções, normalização e regras de exibição estão em `modules/stores/profile.ts`.

| Campo | Onde preencher | Vitrine pública |
| --- | --- | --- |
| Segmento | cadastro, obrigatório, lista fixa | não aparece |
| Cidade e estado | cadastro, obrigatórios | aparecem |
| CEP | cadastro, opcional | só é usado no link do mapa, com `showFullAddress` |
| Bairro | configurações, opcional | aparece |
| Rua, número e complemento | configurações, opcionais | somente com `showFullAddress` |
| Horário e Instagram | configurações, opcionais | aparecem |
| Catálogo de lojas (`directoryOptIn`) | configurações | não aparece |

- `showFullAddress` e `directoryOptIn` começam ligados. A migração que mudou esse padrão preservou a
  escolha de quem já tinha preenchido cidade ou rua.
- Lojas criadas antes desses campos continuam funcionando e podem salvar as configurações sem
  preenchê-los. Bairro ou rua exigem cidade e estado; rua exige número, que pode ser `s/n`.
- `withPublicAddress` remove CEP, rua, número e complemento no servidor quando a exibição está
  desligada. Toda saída pública da loja, inclusive a prévia, deve passar por essa função.
- O catálogo de lojas ainda não existe. Ele só deve listar lojas com `directoryOptIn` e com segmento,
  cidade e estado preenchidos.
- A cidade pode ser digitada. Ao agrupar lojas, compare cidade normalizada (sem acentos e
  maiúsculas) junto do estado.

## Busca por CEP

`GET /api/admin/cep/{cep}` exige sessão, limita 30 buscas por minuto por conta em cada instância e
consulta o [ViaCEP](https://viacep.com.br) pelo servidor, com limite de 5 segundos. Só o CEP é enviado
ao serviço. CEP inexistente retorna 404 e falha do serviço retorna 502; nos dois casos o lojista
continua podendo preencher o endereço à mão.

## Link do mapa

`mapsLink` monta `Rua, número - Bairro, Cidade - UF, CEP, Brasil`. Complemento e `s/n` ficam fora da
busca: textos como "nº 120, loja 3" fazem o Google Maps perder o endereço. O CEP diferencia ruas com o
mesmo nome na cidade.

## Outras regras

- O Instagram aceita `@usuario` ou o link do perfil e guarda só o usuário.

Rotas novas de primeiro nível em `app/` precisam entrar em `reservedSlugs`; um teste unitário falha
quando alguma fica de fora.
