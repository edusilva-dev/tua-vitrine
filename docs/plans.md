# Planos e permissões

Uma conta autenticada possui uma loja, uma vitrine pública e uma assinatura. O endereço público usa o slug da loja. Campanhas promocionais pertencem à mesma vitrine e não criam outros endereços.

| Recurso | Free | Essencial | Profissional |
| --- | --- | --- | --- |
| Preço mensal | R$ 0 | R$ 19 | R$ 39 |
| Produtos publicados | 10 | 100 | até 1.000 |
| Importação Excel | não | sim | sim |
| Métricas | últimos 7 dias | histórico | histórico |
| Logo, endereço, horário e Instagram | sim | sim | sim |
| Cor, frase e modelo da vitrine | não | sim | sim |
| Envio do carrinho pelo WhatsApp | sim | sim | sim |
| Pedidos no painel | só a contagem do mês | só a contagem do mês | sim |
| Campanha promocional | não | não | sim |
| Marca tua vitrine | sim | não | não |

O primeiro produto ativa a loja. Quando o cadastro começa por um plano pago, a ativação também inicia 14 dias de Profissional sem cartão; a entrada pelo Free não inicia o trial. Ao terminar o trial ou perder uma assinatura ativa, nenhum dado é apagado: cor, frase, modelo, campanha e pedidos ficam guardados, deixam de ter efeito e voltam se o lojista retornar ao plano. Salvar as configurações sem permissão não altera a aparência guardada. Quando o catálogo excede o novo limite, o lojista escolhe quais produtos permanecem publicados; os demais ficam salvos como rascunho.

As métricas contam visitas, visualizações, curtidas e cliques no WhatsApp. O registro de pedidos é descrito em `docs/orders.md`.

O campo available indica se um produto publicado pode ser comprado. O campo published indica se aparece na vitrine e consome uma vaga do plano. Toda regra de permissão é validada no servidor.

A importação aceita arquivos .xlsx de até 5 MB e 500 linhas, usando o modelo baixado no painel. Nome, descrição, preço, categoria e disponibilidade são aceitos; imagens e variantes são ajustadas depois. Linhas válidas entram como rascunho e erros podem ser baixados em CSV.

O Profissional permite uma campanha ativa com título, descrição, banner, chamada e produtos selecionados. O banner filtra esses produtos dentro da vitrine existente.

A página Campanhas mostra o resultado do período atual ou do último encerrado. Abrir a seleção, pelo banner ou por um link com `?campaign=1`, registra `CAMPAIGN_VIEW`. O clique no banner também registra `BANNER_CLICK`, para separar quem veio da vitrine de quem veio do link, que o lojista copia na própria página. Produtos vistos, cliques no WhatsApp e pedidos da mesma visita anônima contam para a campanha quando acontecem até 24 horas depois de uma abertura. O pedido também precisa ter ao menos um item adicionado ao carrinho dentro da campanha (`OrderItem.fromCampaign`); o mesmo produto adicionado pela lista completa não conta. Se o mesmo item for adicionado pelos dois caminhos, conta inteiro para a campanha. Ativar começa uma contagem nova; desativar encerra a contagem e mantém o resultado visível. O valor vendido soma a parte desses itens nos pedidos confirmados e concluídos, com o valor final dividido na proporção dos preços. Como as visualizações de produto contam uma vez por visitante e dia, um produto já visto antes de abrir a campanha não volta a contar.