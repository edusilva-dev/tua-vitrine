import { describe, expect, test } from "bun:test";
import { type ProductDTO, productInputSchema, variantLabel } from "@/modules/catalog/contracts";
import { productPrice } from "@/modules/catalog/pricing";
import { cartSchema, resolveCart, selectionKeys } from "@/modules/storefront/selection";
import { cartMessage, productMessage, whatsappLink } from "@/modules/storefront/whatsapp";
import { normalizeSlug, storeIdentitySchema, whatsappSchema } from "@/modules/stores/contracts";
import { formatWhatsapp } from "@/modules/stores/phone";

const input = {
  name: "Caneca artesanal",
  description: "",
  categoryName: "",
  priceCents: 1990,
  available: true,
  assetIds: [],
  variations: [],
  variants: [],
};

describe("contratos", () => {
  test("slug normaliza acentos e recusa nomes reservados", () => {
    expect(normalizeSlug("Ateliê da Clara")).toBe("atelie-da-clara");
    expect(storeIdentitySchema.safeParse({ name: "Teste", slug: "admin" }).success).toBe(false);
  });
  test("WhatsApp requer DDI e normaliza máscara", () => {
    expect(formatWhatsapp("5511999999999")).toBe("+55 (11) 99999-9999");
    expect(formatWhatsapp("+1 202 555 0123")).toBe("+12025550123");
    expect(whatsappSchema.parse({ whatsapp: "+55 (11) 99999-9999" }).whatsapp).toBe(
      "+5511999999999"
    );
    expect(whatsappSchema.safeParse({ whatsapp: "11999999999" }).success).toBe(false);
  });
  test("preço deve ser centavos inteiros e combinações únicas", () => {
    expect(productInputSchema.safeParse({ ...input, priceCents: 19.9 }).success).toBe(false);
    expect(
      productInputSchema.safeParse({
        ...input,
        discountPriceCents: input.priceCents,
      }).success
    ).toBe(false);
    expect(
      productInputSchema.safeParse({
        ...input,
        discountPriceCents: 1490,
      }).success
    ).toBe(true);
    const variant = { label: "Azul", options: { Cor: "Azul" }, priceCents: 1990, available: true };

    expect(productInputSchema.safeParse({ ...input, variants: [variant, variant] }).success).toBe(
      false
    );
    expect(
      productInputSchema.safeParse({
        ...input,
        variants: [variant, { ...variant, options: { Tamanho: "P" } }],
      }).success
    ).toBe(false);
    expect(
      productInputSchema.safeParse({
        ...input,
        variations: ["Cor: Azul"],
        variants: [variant],
      }).success
    ).toBe(false);
  });
  test("nome exibido da variante é derivado da combinação", () => {
    expect(variantLabel({ Tamanho: "M", Cor: "Azul" })).toBe("Azul / M");
  });
  test("preço promocional calcula valor atual e percentual", () => {
    const product = {
      priceCents: 2000,
      discountPriceCents: 1500,
      variants: [],
    } as unknown as ProductDTO;

    expect(productPrice(product)).toEqual({
      currentPriceCents: 1500,
      originalPriceCents: 2000,
      discountPercent: 25,
    });
  });
});
describe("seleções e WhatsApp", () => {
  const productId = "11111111-1111-4111-8111-111111111111";

  test("localStorage é isolado pelo ID, e dados inválidos são rejeitados", () => {
    expect(selectionKeys("a").cart).not.toBe(selectionKeys("b").cart);
    expect(cartSchema.safeParse([{ productId, quantity: -1 }]).success).toBe(false);
  });
  test("produto removido permanece visível como indisponível", () => {
    const lines = resolveCart([{ productId, variantId: null, name: "Caneca", quantity: 2 }], []);

    expect(lines[0]?.available).toBe(false);
    expect(lines[0]?.label).toBe("Caneca");
  });
  test("mensagem preserva acentos, quantidades e preço", () => {
    const lines = [
      {
        productId,
        variantId: null,
        name: "Caneca",
        quantity: 2,
        product: null,
        label: "Caneca · Azul",
        priceCents: 1990,
        available: true,
      },
    ];
    const message = cartMessage("Ateliê", lines);
    const url = new URL(whatsappLink("+55 11 99999-9999", message));

    expect(url.pathname).toBe("/5511999999999");
    expect(url.searchParams.get("text")).toContain("2x Caneca · Azul");
    expect(message).toContain("39,80");
    expect(message).not.toContain("http");
    expect(message).not.toContain("Pedido #");
    expect(cartMessage("Ateliê", lines, 1042)).toStartWith("Pedido #1042\n\nOlá, Ateliê!");
  });
  test("preço a partir de fica claro na mensagem, com a opção a combinar", () => {
    const kit = {
      id: productId,
      name: "Kit presente",
      priceCents: 21990,
      priceStartsAt: true,
      variations: ["Kit pequeno", "Kit grande"],
      variants: [],
    } as unknown as ProductDTO;
    const lines = [
      {
        productId,
        variantId: null,
        name: "Kit presente",
        quantity: 2,
        product: kit,
        label: "Kit presente",
        priceCents: 21990,
        available: true,
      },
    ];
    const message = cartMessage("Varanda", lines);

    expect(message).toContain("• 2x Kit presente (opção a combinar) — a partir de R$");
    expect(message).toContain("Subtotal estimado: a partir de R$");
    expect(productMessage("Varanda", kit, 1, 21990)).toContain(
      "1x Kit presente (opção a combinar) (a partir de R$"
    );
    expect(
      productMessage("Varanda", { ...kit, priceStartsAt: false, variations: [] }, 1, 21990)
    ).not.toContain("a partir de");
  });
});
