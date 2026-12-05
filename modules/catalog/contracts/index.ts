import { z } from "zod";

const cents = z.number().int().min(0).max(999999999);

export const variantInputSchema = z.object({
  id: z.string().uuid().optional(),
  // Kept optional for backwards compatibility with clients that still send it.
  // The server derives the persisted label from the selected option values.
  label: z.string().trim().max(120).optional(),
  options: z.record(z.string().min(1).max(40), z.string().min(1).max(60)),
  priceCents: cents,
  discountPriceCents: cents.min(1).nullable().optional(),
  available: z.boolean(),
});

export function variantLabel(options: Record<string, string>): string {
  return Object.entries(options)
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([, value]) => value.trim())
    .filter(Boolean)
    .join(" / ");
}

export const productInputSchema = z
  .object({
    name: z.string().trim().min(2, "Informe pelo menos 2 caracteres.").max(120),
    description: z.string().trim().max(5000),
    priceCents: cents,
    discountPriceCents: cents.min(1).nullable().optional(),
    priceStartsAt: z.boolean().optional(),
    available: z.boolean(),
    categoryName: z.string().trim().max(60),
    assetIds: z.array(z.string().uuid()).max(5),
    variations: z.array(z.string().trim().min(1).max(5000)).max(100),
    variants: z.array(variantInputSchema).max(100),
  })
  .superRefine((value, ctx) => {
    if (value.variations.length && value.variants.length) {
      ctx.addIssue({
        code: "custom",
        path: ["variations"],
        message: "Use apenas as variações simples.",
      });
    }

    if (value.discountPriceCents != null && value.discountPriceCents >= value.priceCents) {
      ctx.addIssue({
        code: "custom",
        path: ["discountPriceCents"],
        message: "O preço com desconto deve ser menor que o preço normal.",
      });
    }

    for (const [index, variant] of value.variants.entries()) {
      if (variant.discountPriceCents != null && variant.discountPriceCents >= variant.priceCents) {
        ctx.addIssue({
          code: "custom",
          path: ["variants", index, "discountPriceCents"],
          message: "O preço com desconto deve ser menor que o preço normal.",
        });
      }
    }

    const keys = value.variants.map((variant) =>
      JSON.stringify(Object.entries(variant.options).sort(([a], [b]) => a.localeCompare(b)))
    );

    if (new Set(keys).size !== keys.length) {
      ctx.addIssue({
        code: "custom",
        path: ["variants"],
        message: "As combinações devem ser únicas.",
      });
    }

    const dimensions = value.variants[0]
      ? Object.keys(value.variants[0].options).sort().join("|")
      : "";

    for (const [index, variant] of value.variants.entries()) {
      if (
        !Object.keys(variant.options).length ||
        Object.keys(variant.options).sort().join("|") !== dimensions
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["variants", index],
          message: "Preencha as mesmas opções em todas as variantes.",
        });
      }
    }
  });

export type ProductInput = z.infer<typeof productInputSchema>;

export type VariantDTO = {
  id: string;
  label: string;
  options: Record<string, string>;
  priceCents: number;
  discountPriceCents: number | null;
  available: boolean;
};

export type AssetDTO = { id: string; url: string; width: number; height: number };

export type CategoryDTO = { id: string; name: string; position: number };

export const categoryOrderSchema = z.object({
  categoryIds: z.array(z.string().uuid()).max(200),
});

export type ProductDTO = {
  id: string;
  storeId: string;
  name: string;
  description: string;
  priceCents: number;
  discountPriceCents: number | null;
  priceStartsAt: boolean;
  available: boolean;
  published: boolean;
  category: CategoryDTO | null;
  images: AssetDTO[];
  variations: string[];
  variants: VariantDTO[];
  createdAt: string;
  updatedAt: string;
};

// O maior plano tem 1.000 produtos (42 páginas); acima disso a lista só fica vazia.
export const MAX_PRODUCT_PAGE = 1_000;

export type ProductListDTO = {
  data: ProductDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

export type ProductOptionFilterDTO = { name: string; values: string[] };

export type ProductFilters = {
  q?: string;
  category?: string;
  available?: string;
  variants?: Record<string, string>;
  page?: number;
};

export function encodeVariantFilter(name: string, value: string): string {
  return JSON.stringify([name, value]);
}

export function parseVariantFilters(values: string | string[] | undefined): Record<string, string> {
  const result: Record<string, string> = {};

  for (const raw of typeof values === "string" ? [values] : (values ?? [])) {
    try {
      const parsed = z
        .tuple([z.string().min(1).max(40), z.string().min(1).max(60)])
        .parse(JSON.parse(raw));

      result[parsed[0]] = parsed[1];
    } catch {
      // Invalid filters are ignored so a malformed URL cannot break the storefront.
    }
  }

  return result;
}
