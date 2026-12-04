import { z } from "zod";

export const MAX_ORDER_CENTS = 2_000_000_000;

export const STALE_ORDER_DAYS = 7;

export const orderStatusSchema = z.enum(["NEW", "CONFIRMED", "COMPLETED", "CANCELED"]);

export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const orderStatusLabels: Record<OrderStatus, string> = {
  NEW: "Novo",
  CONFIRMED: "Confirmado",
  COMPLETED: "Concluído",
  CANCELED: "Cancelado",
};

export const orderTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  NEW: ["CONFIRMED", "CANCELED"],
  CONFIRMED: ["COMPLETED", "CANCELED"],
  COMPLETED: ["CONFIRMED"],
  CANCELED: ["NEW"],
};

export const orderCreationSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        variantId: z.string().uuid().nullable(),
        quantity: z.number().int().min(1).max(99),
        fromCampaign: z.boolean().default(false),
      })
    )
    .min(1)
    .max(100)
    .refine(
      (items) =>
        new Set(items.map((item) => `${item.productId}:${item.variantId}`)).size === items.length,
      "O pedido tem itens repetidos."
    ),
  expectedSubtotalCents: z.number().int().nonnegative(),
});

export type OrderCreationInput = z.infer<typeof orderCreationSchema>;

export const orderUpdateSchema = z.object({
  currentStatus: orderStatusSchema,
  status: orderStatusSchema,
  finalCents: z.number().int().min(0).max(MAX_ORDER_CENTS).nullable(),
  note: z.string().trim().max(160, "Use no máximo 160 caracteres."),
});

export type OrderUpdateInput = z.infer<typeof orderUpdateSchema>;

export const orderFiltersSchema = z.object({
  status: orderStatusSchema.optional().catch(undefined),
  // Aceita o número como aparece na mensagem, por exemplo "#1042".
  number: z
    .string()
    .transform((value) => Number(value.replace(/\D/g, "")))
    .pipe(z.number().int().positive().max(2_147_483_647))
    .optional()
    .catch(undefined),
  page: z.coerce.number().int().positive().max(100_000).catch(1),
});

export type OrderFilters = z.infer<typeof orderFiltersSchema>;

export type OrderDTO = {
  id: string;
  number: number;
  status: OrderStatus;
  stale: boolean;
  subtotalCents: number;
  finalCents: number | null;
  note: string;
  createdAt: string;
  items: { id: string; label: string; unitPriceCents: number; quantity: number }[];
};

export type OrderListDTO = {
  items: OrderDTO[];
  page: number;
  total: number;
  totalPages: number;
  staleCount: number;
};

export type OrderSummaryDTO = {
  received: number;
  confirmed: number;
  confirmedCents: number;
};
