import { afterAll, beforeAll, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/server/db";
import { recordEvent } from "@/modules/analytics/server/service";
import { getPromotionResults, savePromotionCampaign } from "@/modules/promotions/server/service";

const database = new URL(process.env.DATABASE_URL ?? "http://invalid");

if (
  !["localhost", "127.0.0.1", "db"].includes(database.hostname) ||
  database.pathname !== "/tuavitrine_test"
) {
  throw new Error("Testes de campanha exigem o banco local isolado tuavitrine_test.");
}

const HOUR = 60 * 60 * 1000;
const start = new Date(Date.now() - 72 * HOUR);
const store = { storeId: randomUUID() };
const otherStore = { storeId: randomUUID() };
const productId = randomUUID();
const [visitor, returning, direct] = [randomUUID(), randomUUID(), randomUUID()] as const;
const campaign = {
  title: "Semana do café",
  description: "",
  ctaLabel: "Ver produtos",
  active: true,
  bannerAssetId: null,
  productIds: [],
};

function at(hours: number) {
  return new Date(start.getTime() + hours * HOUR);
}

function event(sessionId: string, type: string, hours: number, context = store) {
  return {
    ...context,
    sessionId,
    type,
    productId: type === "PRODUCT_VIEW" ? productId : null,
    eventId: randomUUID(),
    dedupeKey: randomUUID(),
    occurredAt: at(hours),
  };
}

let orderNumber = 1000;

function order(
  sessionId: string | null,
  hours: number,
  status: "NEW" | "CONFIRMED" | "COMPLETED" | "CANCELED",
  finalCents: number | null,
  // Centavos de cada item e se ele foi adicionado dentro da campanha.
  items: [cents: number, fromCampaign: boolean][] = [[1000, true]]
) {
  orderNumber += 1;

  return {
    ...store,
    sessionId,
    number: orderNumber,
    status,
    contentHash: String(orderNumber),
    subtotalCents: items.reduce((sum, [cents]) => sum + cents, 0),
    finalCents,
    createdAt: at(hours),
    items: {
      create: items.map(([unitPriceCents, fromCampaign], position) => ({
        productId,
        label: "Café",
        unitPriceCents,
        quantity: 1,
        position,
        fromCampaign,
      })),
    },
  };
}

beforeAll(async () => {
  for (const { storeId } of [store, otherStore]) {
    await db.store.create({
      data: {
        id: storeId,
        name: "Loja de campanha",
        slug: `campanha-${storeId}`,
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

  await db.product.create({
    data: {
      ...store,
      id: productId,
      name: "Café",
      description: "",
      priceCents: 1000,
      published: true,
    },
  });
  await db.anonymousSession.createMany({
    data: [visitor, returning, direct].map((id) => ({
      id,
      tokenHash: id,
      expiresAt: new Date(Date.now() + 24 * HOUR),
    })),
  });
});

afterAll(async () => {
  await db.metricEvent.deleteMany({
    where: { storeId: { in: [store.storeId, otherStore.storeId] } },
  });
  await db.store.deleteMany({ where: { id: { in: [store.storeId, otherStore.storeId] } } });
  await db.anonymousSession.deleteMany({ where: { id: { in: [visitor, returning, direct] } } });
});

test("atribui à campanha somente o que veio até 24 horas depois da abertura", async () => {
  expect(await getPromotionResults(store)).toBeNull();

  await savePromotionCampaign(store, { ...campaign, active: false }, at(-1));
  expect(await getPromotionResults(store)).toBeNull();

  await savePromotionCampaign(store, campaign, start);
  await savePromotionCampaign(otherStore, campaign, start);
  await db.metricEvent.createMany({
    data: [
      event(visitor, "PRODUCT_VIEW", 0.5),
      event(visitor, "BANNER_CLICK", -1),
      event(visitor, "BANNER_CLICK", 1),
      event(visitor, "BANNER_CLICK", 2),
      event(direct, "BANNER_CLICK", 5, otherStore),
      event(visitor, "CAMPAIGN_VIEW", 1),
      event(visitor, "CAMPAIGN_VIEW", 2),
      event(visitor, "PRODUCT_VIEW", 2),
      event(visitor, "WHATSAPP_CLICK", 3),
      event(visitor, "WHATSAPP_CLICK", 27),
      event(returning, "CAMPAIGN_VIEW", 4),
      event(direct, "STORE_VIEW", 4),
      event(direct, "PRODUCT_VIEW", 5),
      event(direct, "CAMPAIGN_VIEW", 5, otherStore),
    ],
  });

  for (const data of [
    order(visitor, 3, "COMPLETED", 2500),
    order(returning, 5, "CONFIRMED", 1000),
    order(returning, 6, "CANCELED", null),
    order(returning, 30, "CONFIRMED", 9000),
    order(direct, 6, "CONFIRMED", 9000),
    order(null, 6, "CONFIRMED", 9000),
    // O mesmo produto pedido pela lista completa não é venda da campanha.
    order(visitor, 4, "COMPLETED", 9000, [[1000, false]]),
    // Pedido misto com desconto: só a parte da campanha entra.
    order(visitor, 5, "CONFIRMED", 3600, [
      [1000, true],
      [3000, false],
    ]),
  ])
    await db.order.create({ data });

  expect(await getPromotionResults(store)).toEqual({
    startedAt: start.toISOString(),
    endedAt: null,
    bannerClicks: 2,
    visitors: 2,
    productViews: 1,
    whatsappClicks: 1,
    orders: 4,
    confirmedOrders: 3,
    confirmedCents: 4400,
  });
  expect(await getPromotionResults(otherStore)).toMatchObject({ visitors: 1, orders: 0 });
});

test("editar mantém a contagem, desativar encerra e ativar de novo recomeça", async () => {
  await savePromotionCampaign(store, { ...campaign, title: "Novo título" }, at(10));
  expect(await getPromotionResults(store)).toMatchObject({
    startedAt: start.toISOString(),
    visitors: 2,
  });

  await savePromotionCampaign(store, { ...campaign, active: false }, at(40));
  await db.metricEvent.createMany({
    data: [event(direct, "CAMPAIGN_VIEW", 41), event(direct, "BANNER_CLICK", 41)],
  });
  expect(await getPromotionResults(store)).toMatchObject({
    endedAt: at(40).toISOString(),
    bannerClicks: 2,
    visitors: 2,
    orders: 4,
  });

  await savePromotionCampaign(store, campaign, at(50));
  expect(await getPromotionResults(store)).toMatchObject({
    startedAt: at(50).toISOString(),
    endedAt: null,
    visitors: 0,
    orders: 0,
    confirmedCents: 0,
  });

  await recordEvent(store, direct, { eventId: randomUUID(), type: "CAMPAIGN_VIEW" });
  await recordEvent(store, direct, { eventId: randomUUID(), type: "BANNER_CLICK" });
  expect(await getPromotionResults(store)).toMatchObject({ visitors: 1, bannerClicks: 1 });
});

test("os resultados exigem o plano Profissional", async () => {
  await db.storeSubscription.update({
    where: { storeId: store.storeId },
    data: { plan: "ESSENTIAL" },
  });
  expect(await getPromotionResults(store)).toBeNull();
});
