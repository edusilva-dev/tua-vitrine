import { afterAll, beforeAll, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/server/db";
import { getMetrics, recordEvent } from "@/modules/analytics/server/service";
import { orderFiltersSchema } from "@/modules/orders/contracts";
import {
  cancelStaleOrders,
  countMonthOrders,
  countNewOrders,
  createOrder,
  getOrderSummary,
  listOrders,
  startOfBrasiliaMonth,
  updateOrder,
} from "@/modules/orders/server/service";

const database = new URL(process.env.DATABASE_URL ?? "http://invalid");

if (
  !["localhost", "127.0.0.1", "db"].includes(database.hostname) ||
  database.pathname !== "/tuavitrine_test"
) {
  throw new Error("Testes de pedidos exigem o banco local isolado tuavitrine_test.");
}

const store = { storeId: randomUUID() };
const otherStore = { storeId: randomUUID() };
const sessions = [randomUUID(), randomUUID(), randomUUID()] as const;
const mug = randomUUID();
const shirt = randomUUID();
const shirtVariant = randomUUID();
const draft = randomUUID();
const filters = orderFiltersSchema.parse({});

function cart(quantity: number, expectedSubtotalCents = quantity * 1990) {
  return { items: [{ productId: mug, variantId: null, quantity }], expectedSubtotalCents };
}

beforeAll(async () => {
  for (const { storeId } of [store, otherStore]) {
    await db.store.create({
      data: {
        id: storeId,
        name: "Loja de pedidos",
        slug: `pedidos-${storeId}`,
        whatsapp: "+5511999999999",
        status: "ACTIVE",
        onboardingCompletedAt: new Date(),
      },
    });
    await db.storeSubscription.create({
      data: {
        storeId,
        stripeCustomerId: `cus_${storeId}`,
        plan: "PROFESSIONAL",
        status: "ACTIVE",
      },
    });
  }

  await db.product.createMany({
    data: [
      { id: mug, name: "Caneca", priceCents: 2500, discountPriceCents: 1990, published: true },
      { id: shirt, name: "Camiseta", priceCents: 5000, published: true },
      { id: draft, name: "Rascunho", priceCents: 1000, published: false },
    ].map((product) => ({ ...product, storeId: store.storeId, description: "", available: true })),
  });
  await db.productVariant.create({
    data: {
      id: shirtVariant,
      storeId: store.storeId,
      productId: shirt,
      label: "M",
      combinationKey: JSON.stringify([["Tamanho", "M"]]),
      priceCents: 5500,
      available: true,
    },
  });
  await db.anonymousSession.createMany({
    data: sessions.map((id) => ({ id, tokenHash: id, expiresAt: new Date(Date.now() + 86400000) })),
  });
});

afterAll(async () => {
  await db.store.deleteMany({ where: { id: { in: [store.storeId, otherStore.storeId] } } });
  await db.anonymousSession.deleteMany({ where: { id: { in: [...sessions] } } });
});

test("pedido usa preços do servidor, numera em sequência e não repete o mesmo carrinho", async () => {
  const before = await db.store.findUniqueOrThrow({ where: { id: store.storeId } });
  const input = {
    items: [
      { productId: mug, variantId: null, quantity: 2, fromCampaign: true },
      { productId: shirt, variantId: shirtVariant, quantity: 1 },
    ],
    expectedSubtotalCents: 2 * 1990 + 5500,
  };
  const repeated = await Promise.all([
    createOrder(store, sessions[0], input),
    createOrder(store, sessions[0], input),
  ]);

  expect(repeated).toEqual([{ number: 1001 }, { number: 1001 }]);
  expect(await createOrder(store, sessions[1], input)).toEqual({ number: 1002 });
  expect(await createOrder(store, sessions[0], cart(1))).toEqual({ number: 1003 });

  const { items, total } = await listOrders(store, orderFiltersSchema.parse({ number: "#1001" }));

  expect(total).toBe(1);
  expect(items[0]).toMatchObject({ status: "NEW", subtotalCents: 9480, finalCents: null });
  expect(items[0]?.items).toMatchObject([
    { label: "Caneca", unitPriceCents: 1990, quantity: 2 },
    { label: "Camiseta · M", unitPriceCents: 5500, quantity: 1 },
  ]);
  expect(
    await db.orderItem.findMany({
      where: { storeId: store.storeId, order: { number: 1001 } },
      orderBy: { position: "asc" },
      select: { fromCampaign: true },
    })
  ).toEqual([{ fromCampaign: true }, { fromCampaign: false }]);
  expect(await db.store.findUniqueOrThrow({ where: { id: store.storeId } })).toMatchObject({
    updatedAt: before.updatedAt,
  });
});

test("recusa valor divergente, rascunho, variante ausente e produto de outra loja", async () => {
  const total = await countMonthOrders(store);

  for (const [context, input] of [
    [store, cart(1, 1)],
    [
      store,
      { items: [{ productId: draft, variantId: null, quantity: 1 }], expectedSubtotalCents: 1000 },
    ],
    [
      store,
      { items: [{ productId: shirt, variantId: null, quantity: 1 }], expectedSubtotalCents: 5000 },
    ],
    [otherStore, cart(1)],
  ] as const)
    await expect(createOrder(context, sessions[2], input)).rejects.toMatchObject({
      status: 409,
      code: "ORDER_CHANGED",
    });

  await expect(
    createOrder(store, sessions[2], { ...cart(1), items: [...cart(1).items, ...cart(1).items] })
  ).rejects.toThrow();
  expect(await countMonthOrders(store)).toBe(total);
  expect(await countMonthOrders(otherStore)).toBe(0);
});

test("acompanha o pedido, soma as vendas e impede mudanças conflitantes ou de outra loja", async () => {
  const { number } = await createOrder(store, sessions[2], cart(3));
  const order = await db.order.findFirstOrThrow({ where: { storeId: store.storeId, number } });
  const confirm = {
    currentStatus: "NEW",
    status: "CONFIRMED",
    finalCents: null,
    note: " Retirada ",
  };

  await expect(updateOrder(otherStore, order.id, confirm)).rejects.toMatchObject({ status: 404 });
  await expect(
    updateOrder(store, order.id, { ...confirm, status: "COMPLETED" })
  ).rejects.toMatchObject({ code: "ORDER_TRANSITION" });

  expect(await updateOrder(store, order.id, confirm)).toMatchObject({
    status: "CONFIRMED",
    finalCents: 5970,
    note: "Retirada",
  });
  await expect(updateOrder(store, order.id, confirm)).rejects.toMatchObject({
    code: "ORDER_CONFLICT",
  });

  await updateOrder(store, order.id, {
    currentStatus: "CONFIRMED",
    status: "COMPLETED",
    finalCents: 7000,
    note: "",
  });

  expect(await getOrderSummary(store)).toMatchObject({ confirmed: 1, confirmedCents: 7000 });

  const reopened = { finalCents: 7000, note: "" };

  await updateOrder(store, order.id, {
    ...reopened,
    currentStatus: "COMPLETED",
    status: "CONFIRMED",
  });
  expect(
    await updateOrder(store, order.id, {
      ...reopened,
      currentStatus: "CONFIRMED",
      status: "CANCELED",
    })
  ).toMatchObject({ status: "CANCELED", finalCents: null });
  expect(await getOrderSummary(store)).toMatchObject({ confirmed: 0, confirmedCents: 0 });

  // Um pedido já tratado não é reaproveitado quando o cliente envia o mesmo carrinho.
  expect((await createOrder(store, sessions[2], cart(3))).number).toBeGreaterThan(number);
});

test("cancela em lote somente pedidos novos e antigos da própria loja", async () => {
  const old = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);

  await createOrder(store, sessions[1], cart(5), old);
  await db.order.create({
    data: {
      storeId: otherStore.storeId,
      number: 1001,
      contentHash: "outra",
      subtotalCents: 100,
      createdAt: old,
    },
  });

  const newOrders = await countNewOrders(store);

  expect((await listOrders(store, filters)).staleCount).toBe(1);
  expect(await cancelStaleOrders(store)).toEqual({ canceled: 1 });
  expect(await countNewOrders(store)).toBe(newOrders - 1);
  expect((await listOrders(otherStore, filters)).items[0]).toMatchObject({
    status: "NEW",
    stale: true,
  });
});

test("sem o Profissional o pedido continua sendo registrado, mas só a contagem fica visível", async () => {
  const { storeId } = store;

  await db.storeSubscription.update({ where: { storeId }, data: { plan: "ESSENTIAL" } });

  const before = await countMonthOrders(store);

  await createOrder(store, sessions[2], cart(7));
  expect(await countMonthOrders(store)).toBe(before + 1);

  const order = await db.order.findFirstOrThrow({ where: { storeId, status: "NEW" } });
  const denied = { status: 403, code: "PLAN_REQUIRED" };

  await expect(listOrders(store, filters)).rejects.toMatchObject(denied);
  await expect(getOrderSummary(store)).rejects.toMatchObject(denied);
  await expect(cancelStaleOrders(store)).rejects.toMatchObject(denied);
  await expect(
    updateOrder(store, order.id, {
      currentStatus: "NEW",
      status: "CONFIRMED",
      finalCents: null,
      note: "",
    })
  ).rejects.toMatchObject(denied);
});

test("cliques no WhatsApp entram nas métricas sem duplicar o mesmo evento", async () => {
  const event = { eventId: randomUUID(), type: "WHATSAPP_CLICK" };

  await recordEvent(store, sessions[0], event);
  await recordEvent(store, sessions[0], event);
  await recordEvent(store, sessions[0], { ...event, eventId: randomUUID() });

  const metrics = await getMetrics(store);

  expect(metrics).toMatchObject({ whatsappClicks: 2, impressions: 0, productViews: 0 });
  expect(metrics.timeline.at(-1)).toMatchObject({ whatsappClicks: 2, impressions: 0 });

  const year = new Date().getUTCFullYear() - 1;
  const monthly = await getMetrics(store, {
    from: `${year}-01-01`,
    to: new Date().toISOString().slice(0, 10),
  });

  expect(monthly.period.interval).toBe("MONTH");
  expect(monthly.timeline.at(-1)).toMatchObject({ whatsappClicks: 2 });
});

test("o mês começa à meia-noite de Brasília", () => {
  expect(startOfBrasiliaMonth(new Date("2026-12-01T02:59:00.000Z")).toISOString()).toBe(
    "2026-11-01T03:00:00.000Z"
  );
  expect(startOfBrasiliaMonth(new Date("2026-12-01T03:00:00.000Z")).toISOString()).toBe(
    "2026-12-01T03:00:00.000Z"
  );
});
