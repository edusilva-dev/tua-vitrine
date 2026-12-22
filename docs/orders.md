# Pedidos

Um pedido é o registro de um carrinho enviado pelo WhatsApp. Ele não reserva produto, não cobra e não guarda nome, telefone ou endereço do cliente. A negociação continua na conversa.

## Registro

`POST /api/stores/[slug]/orders` recebe produto, variante e quantidade, além do subtotal que o cliente viu. O servidor relê os produtos publicados, calcula os preços e responde 409 quando algo ficou indisponível ou o subtotal mudou. O item guarda uma cópia do nome e do preço, então editar ou excluir o produto não altera pedidos antigos.

A numeração é por loja e começa em 1001. A mesma sessão que reenvia o mesmo carrinho em até 24 horas, com o pedido ainda novo, recebe o mesmo número. Uma trava na linha da loja serializa a numeração e os toques repetidos.

Cada IP registra até 20 pedidos por minuto em uma loja, mesmo sem cookie. Acima disso a API responde 429 e o WhatsApp abre com a mensagem sem número.

O registro acontece em todos os planos. O carrinho espera até 4 segundos: se o registro falhar, o WhatsApp abre com a mensagem sem número, porque perder o registro é melhor que perder a venda. Nesse caso de demora, o pedido ainda pode aparecer no painel. O preview não cria pedidos, e a conversa iniciada direto em um produto também não.

## Painel

`/admin/orders` é do plano Profissional, incluindo o trial. Os demais planos veem somente quantos pedidos a vitrine recebeu no mês.

| Status | Próximos passos |
| --- | --- |
| Novo | confirmar ou cancelar |
| Confirmado | concluir ou cancelar |
| Concluído | reabrir como confirmado |
| Cancelado | reabrir como novo |

Confirmar define o valor final, que começa igual ao subtotal e pode incluir frete ou desconto. Cancelar ou reabrir como novo limpa esse valor. O resumo do mês usa o horário de Brasília e a data em que o pedido chegou; o valor vendido soma os pedidos confirmados e concluídos.

Pedidos novos com mais de 7 dias aparecem como sem resposta e podem ser cancelados de uma vez. Cada mudança informa o status que estava na tela; se outra aba já o alterou, a API responde 409 em vez de sobrescrever.
