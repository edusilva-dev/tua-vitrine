import "server-only";
import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { StoreContext } from "@/lib/server/context";
import { db } from "@/lib/server/db";
import { AppError } from "@/lib/server/http";
import { getEntitlements } from "@/modules/billing/server/entitlements";
import { listProductsByIds } from "@/modules/catalog/server/service";
import { lineKey, resolveCart } from "@/modules/storefront/selection";
import {
  MAX_ORDER_CENTS,
  type OrderDTO,
  type OrderFilters,
  type OrderListDTO,
  type OrderSummaryDTO,
  orderCreationSchema,
  orderTransitions,
  orderUpdateSchema,
  STALE_ORDER_DAYS,
} from "../contracts";

const PAGE_SIZE = 20;
const HOUR_IN_MILLISECONDS = 60 * 60 * 1000;
const REUSE_WINDOW_MILLISECONDS = 24 * HOUR_IN_MILLISECONDS;
const BRASILIA_OFFSET_HOURS = 3;
const orderInclude = { items: { orderBy: { position: "asc" as const } } };

type OrderWithItems = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

function staleBefore(now: Date): Date {
  return new Date(now.getTime() - STALE_ORDER_DAYS * 24 * HOUR_IN_MILLISECONDS);
}

export function startOfBrasiliaMonth(now: Date): Date {
  const local = new Date(now.getTime() - BRASILIA_OFFSET_HOURS * HOUR_IN_MILLISECONDS);

  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1, BRASILIA_OFFSET_HOURS));
}

function toOrderDTO(order: OrderWithItems, now: Date): OrderDTO {
  return {
    id: order.id,
    number: order.number,
    status: order.status,
    stale: order.status === "NEW" && order.createdAt < staleBefore(now),
    subtotalCents: order.subtotalCents,
    finalCents: order.finalCents,
    note: order.note,
    createdAt: order.createdAt.toISOString(),
    items: order.items.map(({ id, label, unitPriceCents, quantity }) => ({
      id,
      label,
      unitPriceCents,
      quantity,
    })),
  };
}

async function assertCanManageOrders(context: StoreContext): Promise<void> {
  const entitlements = await getEntitlements(context);

  if (!entitlements.canManageOrders)
    throw new AppError(
      403,
      "PLAN_REQUIRED",
      "O acompanhamento de pedidos está disponível no plano Profissional."
    );
}

export async function createOrder(
  context: StoreContext,
  sessionId: string,
  input: unknown,
  now = new Date()
): Promise<{ number: number }> {
  const values = orderCreationSchema.parse(input);
  const products = await listProductsByIds(
    context,
    [...new Set(values.items.map((item) => item.productId))],
    { publishedOnly: true }
  );
  const lines = resolveCart(
    values.items.map((item) => ({ ...item, name: "" })),
    products
  );
  const subtotalCents = lines.reduce((sum, line) => sum + line.priceCents * line.quantity, 0);

  if (lines.some((line) => !line.available) || subtotalCents !== values.expectedSubtotalCents)
    throw new AppError(409, "ORDER_CHANGED", "Os preços ou a disponibilidade mudaram.");

  if (subtotalCents > MAX_ORDER_CENTS)
    throw new AppError(422, "ORDER_TOTAL", "O valor do pedido é alto demais para ser registrado.");

  const contentHash = createHash("sha256")
    .update(
      lines
        .map((line) => `${lineKey(line)}:${line.quantity}:${line.priceCents}`)
        .sort()
        .join("|")
    )
    .digest("hex");

  return db.$transaction(async (tx) => {
    // A trava serializa a numeração e impede que dois toques seguidos criem dois pedidos.
    await tx.$queryRaw`
      SELECT 1 FROM "Store" WHERE "id" = ${context.storeId}::uuid FOR NO KEY UPDATE
    `;

    const existing = await tx.order.findFirst({
      where: {
        storeId: context.storeId,
        sessionId,
        contentHash,
        status: "NEW",
        createdAt: { gte: new Date(now.getTime() - REUSE_WINDOW_MILLISECONDS) },
      },
      orderBy: { createdAt: "desc" },
      select: { number: true },
    });

    if (existing) return existing;

    // SQL direto para não alterar Store.updatedAt, usado no sitemap.
    const [store] = await tx.$queryRaw<{ number: number }[]>`
      UPDATE "Store" SET "lastOrderNumber" = "lastOrderNumber" + 1
      WHERE "id" = ${context.storeId}::uuid
      RETURNING "lastOrderNumber" AS number
    `;

    if (!store) throw new AppError(404, "NOT_FOUND", "Loja não encontrada.");

    const order = await tx.order.create({
      data: {
        storeId: context.storeId,
        sessionId,
        number: store.number,
        contentHash,
        subtotalCents,
        createdAt: now,
      },
    });

    await tx.orderItem.createMany({
      data: lines.map((line, position) => ({
        storeId: context.storeId,
        orderId: order.id,
        productId: line.productId,
        label: line.label,
        unitPriceCents: line.priceCents,
        quantity: line.quantity,
        position,
        fromCampaign: line.fromCampaign ?? false,
      })),
    });

    return { number: order.number };
  });
}

export async function listOrders(
  context: StoreContext,
  filters: OrderFilters,
  now = new Date()
): Promise<OrderListDTO> {
  await assertCanManageOrders(context);

  const where = {
    storeId: context.storeId,
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.number ? { number: filters.number } : {}),
  };
  const [total, staleCount] = await Promise.all([
    db.order.count({ where }),
    db.order.count({
      where: { storeId: context.storeId, status: "NEW", createdAt: { lt: staleBefore(now) } },
    }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(filters.page, totalPages);
  const orders = await db.order.findMany({
    where,
    include: orderInclude,
    orderBy: { number: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  return {
    items: orders.map((order) => toOrderDTO(order, now)),
    page,
    total,
    totalPages,
    staleCount,
  };
}

export function countMonthOrders(context: StoreContext, now = new Date()): Promise<number> {
  return db.order.count({
    where: { storeId: context.storeId, createdAt: { gte: startOfBrasiliaMonth(now) } },
  });
}

export async function getOrderSummary(
  context: StoreContext,
  now = new Date()
): Promise<OrderSummaryDTO> {
  await assertCanManageOrders(context);

  const [received, confirmed] = await Promise.all([
    countMonthOrders(context, now),
    db.order.aggregate({
      where: {
        storeId: context.storeId,
        status: { in: ["CONFIRMED", "COMPLETED"] },
        createdAt: { gte: startOfBrasiliaMonth(now) },
      },
      _count: { _all: true },
      _sum: { finalCents: true },
    }),
  ]);

  return {
    received,
    confirmed: confirmed._count._all,
    confirmedCents: confirmed._sum.finalCents ?? 0,
  };
}

export function countNewOrders(context: StoreContext): Promise<number> {
  return db.order.count({ where: { storeId: context.storeId, status: "NEW" } });
}

export async function updateOrder(
  context: StoreContext,
  id: string,
  input: unknown
): Promise<OrderDTO> {
  await assertCanManageOrders(context);

  const values = orderUpdateSchema.parse(input);
  const order = await db.order.findFirst({ where: { id, storeId: context.storeId } });

  if (!order) throw new AppError(404, "NOT_FOUND", "Pedido não encontrado.");

  if (
    values.status !== values.currentStatus &&
    !orderTransitions[values.currentStatus].includes(values.status)
  )
    throw new AppError(422, "ORDER_TRANSITION", "Esta mudança de status não é permitida.");

  const sold = values.status === "CONFIRMED" || values.status === "COMPLETED";
  const { count } = await db.order.updateMany({
    where: { id, storeId: context.storeId, status: values.currentStatus },
    data: {
      status: values.status,
      finalCents: sold ? (values.finalCents ?? order.finalCents ?? order.subtotalCents) : null,
      note: values.note,
    },
  });

  if (!count)
    throw new AppError(
      409,
      "ORDER_CONFLICT",
      "Este pedido foi alterado em outra tela. Atualize a página e tente novamente."
    );

  return toOrderDTO(
    await db.order.findFirstOrThrow({
      where: { id, storeId: context.storeId },
      include: orderInclude,
    }),
    new Date()
  );
}

export async function cancelStaleOrders(
  context: StoreContext,
  now = new Date()
): Promise<{ canceled: number }> {
  await assertCanManageOrders(context);

  const { count } = await db.order.updateMany({
    where: { storeId: context.storeId, status: "NEW", createdAt: { lt: staleBefore(now) } },
    data: { status: "CANCELED" },
  });

  return { canceled: count };
}
