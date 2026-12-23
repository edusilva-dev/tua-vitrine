import { money } from "@/lib/format";
import type { ProductDTO, VariantDTO } from "@/modules/catalog/contracts";
import type { ResolvedLine } from "./selection";

export function whatsappLink(phone: string, message: string) {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}

/** Sem opção escolhida, o preço mostrado é o menor possível, como na vitrine. */
export function priceStartsAt(product: ProductDTO | null, variantId?: string | null) {
  return !!product && !variantId && (product.priceStartsAt || product.variants.length > 0);
}

function optionNote(product: ProductDTO | null, variantId?: string | null) {
  return product && !variantId && product.variations.length ? " (opção a combinar)" : "";
}

export function productMessage(
  storeName: string,
  product: ProductDTO,
  quantity: number,
  priceCents: number,
  variant?: VariantDTO
) {
  const name = `${product.name}${variant ? ` · ${variant.label}` : ""}`;
  const price = priceStartsAt(product, variant?.id)
    ? `a partir de ${money(priceCents)} cada`
    : `${money(priceCents)} cada`;

  return `Olá, ${storeName}! Tenho interesse em ${quantity}x ${name}${optionNote(product, variant?.id)} (${price}). Pode me ajudar?`;
}

export function cartMessage(storeName: string, lines: ResolvedLine[], orderNumber?: number) {
  const subtotal = lines.reduce((sum, line) => sum + line.priceCents * line.quantity, 0);
  const startsAt = lines.some((line) => priceStartsAt(line.product, line.variantId));

  return [
    ...(orderNumber ? [`Pedido #${orderNumber}`, ""] : []),
    `Olá, ${storeName}! Tenho interesse nestes produtos:`,
    "",
    ...lines.map((line) => {
      const total = money(line.priceCents * line.quantity);
      const price = priceStartsAt(line.product, line.variantId) ? `a partir de ${total}` : total;

      return `• ${line.quantity}x ${line.label}${optionNote(line.product, line.variantId)} — ${price}`;
    }),
    "",
    `Subtotal estimado: ${startsAt ? "a partir de " : ""}${money(subtotal)}`,
    "Pode confirmar os valores e a disponibilidade?",
  ].join("\n");
}
