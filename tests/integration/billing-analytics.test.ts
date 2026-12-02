import { afterAll, beforeAll, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { db } from "@/lib/server/db";
import { processStripeEvent } from "@/modules/billing/server/service";
import { createBillingLifecycleRecorder } from "../helpers/billing-lifecycle";

const database = new URL(process.env.DATABASE_URL ?? "http://invalid");

if (
  !["localhost", "127.0.0.1", "db"].includes(database.hostname) ||
  database.pathname !== "/tuavitrine_test"
) {
  throw new Error("Testes de billing exigem o banco local isolado tuavitrine_test.");
}

const marker = randomUUID();
const storeId = randomUUID();
const userId = `billing-analytics-${marker}`;
const customerId = `cus_billing_analytics_${marker}`;
const subscriptionId = `sub_billing_analytics_${marker}`;
const essentialPrice = `price_essential_${marker}`;
const professionalPrice = `price_professional_${marker}`;
const stripeEnvironment = {
  STRIPE_PRICE_BASIC_MONTHLY: process.env.STRIPE_PRICE_BASIC_MONTHLY,
  STRIPE_PRICE_PRO_MONTHLY: process.env.STRIPE_PRICE_PRO_MONTHLY,
};

function subscription(
  status: Stripe.Subscription.Status,
  options: { cancelAtPeriodEnd?: boolean; price?: string } = {}
) {
  return {
    id: subscriptionId,
    customer: customerId,
    status,
    cancel_at_period_end: options.cancelAtPeriodEnd ?? false,
    canceled_at: status === "canceled" ? 1_796_000_000 : null,
    ended_at: status === "canceled" ? 1_796_000_000 : null,
    trial_end: status === "trialing" ? 1_796_000_000 : null,
    items: {
      data: [
        {
          current_period_end: 1_796_000_000,
          price: { id: options.price ?? essentialPrice },
        },
      ],
    },
  } as unknown as Stripe.Subscription;
}

function stripeEvent(id: string, value: Stripe.Subscription) {
  return {
    id,
    type: "customer.subscription.updated",
    data: { object: value },
  } as unknown as Stripe.Event;
}

beforeAll(async () => {
  process.env.STRIPE_PRICE_BASIC_MONTHLY = essentialPrice;
  process.env.STRIPE_PRICE_PRO_MONTHLY = professionalPrice;

  await db.user.create({
    data: {
      id: userId,
      name: "Responsável billing analytics",
      email: `${marker}@example.test`,
      emailVerified: true,
    },
  });
  await db.store.create({
    data: {
      id: storeId,
      name: "Billing analytics",
      slug: `billing-analytics-${marker}`,
      members: { create: { userId } },
      subscription: { create: { stripeCustomerId: customerId } },
    },
  });
});

afterAll(async () => {
  await db.store.deleteMany({ where: { id: storeId } });
  await db.user.deleteMany({ where: { id: userId } });

  for (const [name, value] of Object.entries(stripeEnvironment)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

test("emite início, troca de plano e cancelamentos somente após transições inéditas", async () => {
  const lifecycle = createBillingLifecycleRecorder();
  const startedId = `evt_started_${marker}`;

  await processStripeEvent(stripeEvent(startedId, subscription("active")), lifecycle);
  await processStripeEvent(stripeEvent(startedId, subscription("active")), lifecycle);
  await processStripeEvent(
    stripeEvent(`evt_invoice_equivalent_${marker}`, subscription("active")),
    lifecycle
  );
  await processStripeEvent(
    stripeEvent(`evt_plan_changed_${marker}`, subscription("active", { price: professionalPrice })),
    lifecycle
  );
  await processStripeEvent(
    stripeEvent(
      `evt_cancel_scheduled_${marker}`,
      subscription("active", { cancelAtPeriodEnd: true, price: professionalPrice })
    ),
    lifecycle
  );
  await processStripeEvent(
    stripeEvent(
      `evt_cancel_reverted_${marker}`,
      subscription("active", { price: professionalPrice })
    ),
    lifecycle
  );
  await processStripeEvent(
    stripeEvent(`evt_cancelled_${marker}`, subscription("canceled", { price: professionalPrice })),
    lifecycle
  );

  expect(lifecycle.calls).toEqual([
    {
      event: "subscription_started",
      distinctId: userId,
      input: { storeId, plan: "ESSENTIAL", billingStatus: "ACTIVE" },
    },
    {
      event: "subscription_started",
      distinctId: userId,
      input: { storeId, plan: "PROFESSIONAL", billingStatus: "ACTIVE" },
    },
    {
      event: "subscription_cancelled",
      distinctId: userId,
      input: { storeId, plan: "PROFESSIONAL", effectiveImmediately: false },
    },
    {
      event: "subscription_cancelled",
      distinctId: userId,
      input: { storeId, plan: "PROFESSIONAL", effectiveImmediately: true },
    },
  ]);
});

test("falha do analytics não altera o webhook já confirmado", async () => {
  const eventId = `evt_analytics_failure_${marker}`;

  await expect(
    processStripeEvent(stripeEvent(eventId, subscription("trialing")), {
      analytics: {
        async subscriptionStarted() {
          throw new Error("analytics indisponível");
        },
        async subscriptionCancelled() {
          throw new Error("analytics indisponível");
        },
      },
    })
  ).resolves.toBeUndefined();
  expect(await db.stripeWebhookEvent.findUnique({ where: { id: eventId } })).toMatchObject({
    storeId,
  });
});
