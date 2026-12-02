import "server-only";
import { randomBytes } from "node:crypto";
import Stripe from "stripe";
import { Prisma } from "@/generated/prisma/client";
import type { StoreContext } from "@/lib/server/context";
import { db } from "@/lib/server/db";
import { getEnv } from "@/lib/server/env";
import { AppError } from "@/lib/server/http";
import { logger } from "@/lib/server/logger";
import { assertBillingEnabled, getStripe, getStripePriceIds } from "@/lib/server/stripe";
import {
  type BillingLifecycleOptions,
  billingLifecycleAnalytics,
} from "@/modules/observability/server/billing-lifecycle";
import {
  type BillingPlan,
  billingPlanSchema,
  type PaidBillingPlan,
  paidBillingPlanSchema,
} from "../contracts";
import { getEntitlements } from "./entitlements";

const ACTIVE_STATUSES = new Set(["ACTIVE", "TRIALING", "PAST_DUE", "UNPAID", "PAUSED"]);
const RECOVERABLE_STRIPE_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
  "unpaid",
  "paused",
  "incomplete",
]);
const ANALYTICS_STARTED_STATUSES = new Set(["ACTIVE", "TRIALING"]);
const ANALYTICS_CANCELLED_STATUSES = new Set(["CANCELED", "INCOMPLETE_EXPIRED"]);

type BillingAnalyticsEvent =
  | {
      type: "subscription_started";
      storeId: string;
      userId: string;
      plan: PaidBillingPlan;
      billingStatus: "ACTIVE" | "TRIALING";
    }
  | {
      type: "subscription_cancelled";
      storeId: string;
      userId: string;
      plan: PaidBillingPlan;
      effectiveImmediately: boolean;
    };

function toDate(timestamp: number | null | undefined) {
  return timestamp ? new Date(timestamp * 1000) : null;
}

function customerId(customer: string | Stripe.Customer | Stripe.DeletedCustomer) {
  return typeof customer === "string" ? customer : customer.id;
}

function planFromPrice(priceId: string | undefined): PaidBillingPlan | null {
  if (!priceId) return null;

  const prices = getStripePriceIds();

  if (priceId === prices.ESSENTIAL) return "ESSENTIAL";

  if (priceId === prices.PROFESSIONAL) return "PROFESSIONAL";

  return null;
}

function subscriptionData(subscription: Stripe.Subscription) {
  const periodEnds = subscription.items.data.map((item) => item.current_period_end);
  const periodEnd = periodEnds.length ? Math.max(...periodEnds) : null;
  const status = subscription.status.toUpperCase().replaceAll("-", "_") as
    | "INCOMPLETE"
    | "INCOMPLETE_EXPIRED"
    | "TRIALING"
    | "ACTIVE"
    | "PAST_DUE"
    | "CANCELED"
    | "UNPAID"
    | "PAUSED";

  return {
    stripeSubscriptionId: subscription.id,
    plan: planFromPrice(subscription.items.data[0]?.price.id),
    status,
    currentPeriodEnd: toDate(
      subscription.status === "canceled"
        ? (subscription.ended_at ?? subscription.canceled_at ?? periodEnd)
        : periodEnd
    ),
    trialEnd: toDate(subscription.trial_end),
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
  };
}

async function applyStripeSubscription(
  tx: Prisma.TransactionClient,
  subscription: Stripe.Subscription
): Promise<string | null> {
  const stripeCustomerId = customerId(subscription.customer);
  const nextSubscription = subscriptionData(subscription);

  await tx.storeSubscription.updateMany({
    where: { stripeCustomerId },
    data: nextSubscription,
  });

  const billing = await tx.storeSubscription.findUnique({
    where: { stripeCustomerId },
    select: { storeId: true },
  });
  const resetProfessionalFeatures =
    nextSubscription.plan === "ESSENTIAL" &&
    (nextSubscription.status === "ACTIVE" || nextSubscription.status === "TRIALING");
  const resetToFree = ["CANCELED", "INCOMPLETE_EXPIRED"].includes(nextSubscription.status);

  if (billing && (resetProfessionalFeatures || resetToFree)) {
    await tx.store.update({
      where: { id: billing.storeId },
      data: {
        template: "grid",
        customization: { version: 1, tagline: "" },
        ...(resetToFree ? { primaryColor: "#2563eb" } : {}),
      },
    });
    await tx.promotionCampaign.deleteMany({ where: { storeId: billing.storeId } });
  }

  if (subscription.status === "trialing" || subscription.status === "active") {
    await tx.storeSubscription.updateMany({
      where: { stripeCustomerId, trialUsedAt: null },
      data: { trialUsedAt: new Date() },
    });
  }

  return billing?.storeId ?? null;
}

export async function synchronizeStripeSubscription(subscription: Stripe.Subscription) {
  await db.$transaction((tx) => applyStripeSubscription(tx, subscription));
}

type BillingSnapshot = {
  plan: BillingPlan | null;
  status: string | null;
  stripeSubscriptionId: string | null;
  currentPeriodEnd: string | null;
  trialEnd: string | null;
  cancelAtPeriodEnd: boolean;
};

function billingSnapshot(billing: {
  plan: BillingPlan | null;
  status: string | null;
  stripeSubscriptionId: string | null;
  currentPeriodEnd: Date | null;
  trialEnd: Date | null;
  cancelAtPeriodEnd: boolean;
}): BillingSnapshot {
  return {
    ...billing,
    currentPeriodEnd: billing.currentPeriodEnd?.toISOString() ?? null,
    trialEnd: billing.trialEnd?.toISOString() ?? null,
  };
}

export async function reconcileStripeBillingForStore(
  storeId: string,
  stripe: Stripe = getStripe()
): Promise<{ before: BillingSnapshot; after: BillingSnapshot; remoteFound: boolean }> {
  const billing = await db.storeSubscription.findUnique({ where: { storeId } });

  if (!billing)
    throw new AppError(409, "BILLING_NOT_CONFIGURED", "A loja não possui cliente Stripe local.");

  const before = billingSnapshot(billing);
  let remote: Stripe.Subscription | null = null;

  try {
    if (billing.stripeSubscriptionId) {
      try {
        remote = await stripe.subscriptions.retrieve(billing.stripeSubscriptionId);
      } catch (error) {
        if (!(error instanceof Stripe.errors.StripeInvalidRequestError) || error.statusCode !== 404)
          throw error;
      }
    }

    if (!remote) {
      const subscriptions = await stripe.subscriptions.list({
        customer: billing.stripeCustomerId,
        status: "all",
        limit: 10,
      });

      remote =
        subscriptions.data.find((subscription) =>
          RECOVERABLE_STRIPE_STATUSES.has(subscription.status)
        ) ??
        subscriptions.data[0] ??
        null;
    }
  } catch (error) {
    if (
      error instanceof Stripe.errors.StripeInvalidRequestError &&
      error.code === "resource_missing"
    )
      throw new AppError(
        409,
        "STRIPE_RESOURCE_NOT_FOUND",
        "O cliente ou a assinatura não existe na Stripe deste ambiente. Os dados locais foram preservados."
      );

    if (error instanceof Stripe.errors.StripeError)
      throw new AppError(
        502,
        "STRIPE_RECONCILIATION_FAILED",
        "A Stripe não respondeu à reconciliação. Os dados locais foram preservados."
      );

    throw error;
  }

  if (remote) {
    await synchronizeStripeSubscription(remote);
  } else {
    await db.storeSubscription.update({
      where: { storeId },
      data: {
        plan: null,
        status: null,
        stripeSubscriptionId: null,
        currentPeriodEnd: null,
        trialEnd: null,
        cancelAtPeriodEnd: false,
      },
    });
  }

  const updated = await db.storeSubscription.findUniqueOrThrow({ where: { storeId } });

  return { before, after: billingSnapshot(updated), remoteFound: Boolean(remote) };
}

async function retrieveSubscription(
  stripe: Stripe,
  reference: string | Stripe.Subscription
): Promise<Stripe.Subscription> {
  return typeof reference === "string" ? stripe.subscriptions.retrieve(reference) : reference;
}

async function resolveStripeSubscription(
  stripe: Stripe,
  billing: { stripeCustomerId: string; stripeSubscriptionId: string | null },
  checkoutSessionId?: string
): Promise<Stripe.Subscription | null> {
  if (checkoutSessionId) {
    if (!checkoutSessionId.startsWith("cs_"))
      throw new AppError(400, "INVALID_CHECKOUT_SESSION", "Sessão de checkout inválida.");

    const session = await stripe.checkout.sessions.retrieve(checkoutSessionId, {
      expand: ["subscription"],
    });
    const sessionCustomerId = session.customer ? customerId(session.customer) : null;

    if (sessionCustomerId !== billing.stripeCustomerId)
      throw new AppError(404, "CHECKOUT_NOT_FOUND", "Sessão de checkout não encontrada.");

    if (session.subscription) return retrieveSubscription(stripe, session.subscription);
  }

  if (billing.stripeSubscriptionId) {
    const currentSubscription = await stripe.subscriptions.retrieve(billing.stripeSubscriptionId);

    if (RECOVERABLE_STRIPE_STATUSES.has(currentSubscription.status)) return currentSubscription;
  }

  const subscriptions = await stripe.subscriptions.list({
    customer: billing.stripeCustomerId,
    status: "all",
    limit: 10,
  });

  return (
    subscriptions.data.find((subscription) =>
      RECOVERABLE_STRIPE_STATUSES.has(subscription.status)
    ) ?? null
  );
}

async function ensureCustomer(context: StoreContext) {
  const current = await db.storeSubscription.findUnique({ where: { storeId: context.storeId } });

  if (current) return current;

  const store = await db.store.findUniqueOrThrow({
    where: { id: context.storeId },
    select: { name: true },
  });
  const customer = await getStripe().customers.create(
    { name: store.name, metadata: { storeId: context.storeId } },
    { idempotencyKey: `store-customer-${context.storeId}` }
  );

  try {
    return await db.storeSubscription.create({
      data: { storeId: context.storeId, stripeCustomerId: customer.id },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return db.storeSubscription.findUniqueOrThrow({ where: { storeId: context.storeId } });
    }

    throw error;
  }
}

export async function createCheckout(context: StoreContext, input: unknown) {
  assertBillingEnabled();
  const plan = paidBillingPlanSchema.parse(input);
  const billing = await ensureCustomer(context);
  const stripe = getStripe();
  const liveSubscription = await resolveStripeSubscription(stripe, billing);

  if (liveSubscription) {
    await synchronizeStripeSubscription(liveSubscription);
    throw new AppError(
      409,
      "SUBSCRIPTION_EXISTS",
      "Esta loja já possui uma assinatura. Use o portal para gerenciá-la."
    );
  }

  if (billing.status && ACTIVE_STATUSES.has(billing.status)) {
    throw new AppError(
      409,
      "SUBSCRIPTION_EXISTS",
      "Esta loja já possui uma assinatura. Use o portal para gerenciá-la."
    );
  }

  const appUrl = getEnv().APP_URL;
  const checkoutWindow = Math.floor(Date.now() / (5 * 60 * 1000));
  const session = await stripe.checkout.sessions.create(
    {
      mode: "subscription",
      customer: billing.stripeCustomerId,
      line_items: [{ price: getStripePriceIds()[plan], quantity: 1 }],
      success_url: `${appUrl}/admin/billing?billing=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/#planos`,
      integration_identifier: `tua_vitrine_${randomBytes(4).toString("hex")}`,
    },
    { idempotencyKey: `checkout-${context.storeId}-${plan}-${checkoutWindow}` }
  );

  if (!session.url)
    throw new AppError(502, "STRIPE_SESSION", "O Stripe não retornou o endereço do checkout.");

  return { url: session.url };
}

async function portalConfiguration(stripe: Stripe) {
  const prices = getStripePriceIds();
  const [essentialPrice, professionalPrice, configurations] = await Promise.all([
    stripe.prices.retrieve(prices.ESSENTIAL),
    stripe.prices.retrieve(prices.PROFESSIONAL),
    stripe.billingPortal.configurations.list({ active: true, limit: 100 }),
  ]);
  const pricesByProduct = new Map<string, string[]>();

  for (const price of [essentialPrice, professionalPrice]) {
    const productId = typeof price.product === "string" ? price.product : price.product.id;
    const productPrices = pricesByProduct.get(productId) ?? [];

    productPrices.push(price.id);
    pricesByProduct.set(productId, productPrices);
  }

  const products = Array.from(pricesByProduct, ([product, productIds]) => ({
    product,
    prices: productIds,
  }));
  const configuration = configurations.data.find((item) => item.metadata?.tuaVitrine === "true");
  const features: Stripe.BillingPortal.ConfigurationCreateParams.Features = {
    payment_method_update: { enabled: true },
    invoice_history: { enabled: true },
    subscription_cancel: {
      enabled: true,
      mode: "at_period_end" as const,
      cancellation_reason: {
        enabled: true,
        options: ["too_expensive", "missing_features", "unused", "other"],
      },
    },
    subscription_update: {
      enabled: true,
      default_allowed_updates: ["price"],
      proration_behavior: "always_invoice",
      products,
    },
  };

  if (configuration) {
    return stripe.billingPortal.configurations.update(configuration.id, {
      features,
      metadata: { ...configuration.metadata, tuaVitrine: "true" },
      name: "Tua Vitrine",
    });
  }

  return stripe.billingPortal.configurations.create({
    features,
    metadata: { tuaVitrine: "true" },
    name: "Tua Vitrine",
  });
}

export async function createPortal(context: StoreContext, input?: unknown) {
  assertBillingEnabled();
  const targetPlan: BillingPlan | undefined =
    input === undefined ? undefined : billingPlanSchema.parse(input);
  const billing = await db.storeSubscription.findUnique({ where: { storeId: context.storeId } });

  if (!billing)
    throw new AppError(
      404,
      "NO_BILLING_ACCOUNT",
      "Esta loja ainda não possui uma conta de cobrança."
    );

  const stripe = getStripe();
  const returnUrl = `${getEnv().APP_URL}/admin/billing?billing=updated`;
  let flowData: Stripe.BillingPortal.SessionCreateParams.FlowData | undefined;
  let configurationId: string | undefined;

  if (targetPlan) {
    configurationId = (await portalConfiguration(stripe)).id;

    if (!billing.stripeSubscriptionId)
      throw new AppError(
        409,
        "NO_ACTIVE_SUBSCRIPTION",
        "Esta loja ainda não possui uma assinatura paga para alterar."
      );

    if (targetPlan === billing.plan && !billing.cancelAtPeriodEnd)
      throw new AppError(409, "PLAN_ALREADY_ACTIVE", "Este já é o plano atual da loja.");

    const afterCompletion = {
      type: "redirect" as const,
      redirect: { return_url: returnUrl },
    };

    if (targetPlan === "FREE") {
      flowData = {
        type: "subscription_cancel",
        subscription_cancel: { subscription: billing.stripeSubscriptionId },
        after_completion: afterCompletion,
      };
    } else {
      const subscription = await stripe.subscriptions.retrieve(billing.stripeSubscriptionId);
      const item = subscription.items.data[0];

      if (!item)
        throw new AppError(409, "SUBSCRIPTION_ITEM_MISSING", "A assinatura não possui um plano.");

      flowData = {
        type: "subscription_update_confirm",
        subscription_update_confirm: {
          subscription: billing.stripeSubscriptionId,
          items: [{ id: item.id, price: getStripePriceIds()[targetPlan], quantity: 1 }],
        },
        after_completion: afterCompletion,
      };
    }
  }

  const session = await stripe.billingPortal.sessions.create({
    customer: billing.stripeCustomerId,
    ...(configurationId ? { configuration: configurationId } : {}),
    return_url: `${getEnv().APP_URL}/admin/billing`,
    ...(flowData ? { flow_data: flowData } : {}),
  });

  return { url: session.url };
}

export async function changePlan(context: StoreContext, input: unknown) {
  const targetPlan = billingPlanSchema.parse(input);
  const [billing, entitlements] = await Promise.all([
    db.storeSubscription.findUnique({ where: { storeId: context.storeId } }),
    getEntitlements(context),
  ]);

  if (targetPlan === entitlements.plan && !billing?.cancelAtPeriodEnd)
    throw new AppError(409, "PLAN_ALREADY_ACTIVE", "Este já é o plano atual da loja.");

  if (targetPlan !== "FREE") {
    if (billing?.stripeSubscriptionId && billing.status && ACTIVE_STATUSES.has(billing.status))
      return createPortal(context, targetPlan);

    return createCheckout(context, targetPlan);
  }

  if (billing?.stripeSubscriptionId && billing.status && ACTIVE_STATUSES.has(billing.status))
    return createPortal(context, "FREE");

  const customer = await ensureCustomer(context);

  await db.$transaction([
    db.storeSubscription.update({
      where: { id: customer.id },
      data: {
        plan: "FREE",
        status: "CANCELED",
        trialUsedAt: customer.trialUsedAt ?? new Date(),
        cancelAtPeriodEnd: false,
      },
    }),
    db.store.update({
      where: { id: context.storeId },
      data: {
        primaryColor: "#2563eb",
        template: "grid",
        customization: { version: 1, tagline: "" },
      },
    }),
    db.promotionCampaign.deleteMany({ where: { storeId: context.storeId } }),
  ]);

  return { url: null };
}

export async function getBillingStatus(context: StoreContext, checkoutSessionId?: string) {
  let billing = await db.storeSubscription.findUnique({
    where: { storeId: context.storeId },
    select: {
      plan: true,
      status: true,
      currentPeriodEnd: true,
      trialEnd: true,
      cancelAtPeriodEnd: true,
      stripeCustomerId: true,
      stripeSubscriptionId: true,
    },
  });
  const billingEnabled = getEnv().BILLING_ENABLED;

  if (billingEnabled && billing) {
    try {
      const liveSubscription = await resolveStripeSubscription(
        getStripe(),
        billing,
        checkoutSessionId
      );

      if (liveSubscription) {
        const liveData = subscriptionData(liveSubscription);

        await synchronizeStripeSubscription(liveSubscription);
        billing = { ...billing, ...liveData };
      }
    } catch (error) {
      logger.warn(
        { err: error, storeId: context.storeId },
        "Falha ao reconciliar assinatura com o Stripe."
      );
    }
  }

  const entitlements = await getEntitlements(context);

  return {
    entitlements,
    enabled: billingEnabled,
    plan: billing?.plan ?? null,
    status: billing?.status ?? null,
    currentPeriodEnd: billing?.currentPeriodEnd?.toISOString() ?? null,
    trialEnd: billing?.trialEnd?.toISOString() ?? null,
    cancelAtPeriodEnd: billing?.cancelAtPeriodEnd ?? false,
    canManage: Boolean(billing?.stripeSubscriptionId),
    canSubscribe: !billing?.status || !ACTIVE_STATUSES.has(billing.status),
  };
}

export async function activateInternalTrial(context: StoreContext): Promise<void> {
  if (getEnv().BILLING_ENABLED) {
    const billing = await db.storeSubscription.findUnique({
      where: { storeId: context.storeId },
      select: {
        status: true,
        stripeCustomerId: true,
        stripeSubscriptionId: true,
        trialUsedAt: true,
      },
    });
    const needsStripeValidation =
      billing && !billing.trialUsedAt && (!billing.status || !ACTIVE_STATUSES.has(billing.status));

    if (needsStripeValidation) {
      try {
        const liveSubscription = await resolveStripeSubscription(getStripe(), billing);

        if (liveSubscription) await synchronizeStripeSubscription(liveSubscription);
      } catch (error) {
        logger.error(
          { err: error, storeId: context.storeId },
          "Falha ao validar assinatura antes de ativar o trial."
        );
        throw new AppError(
          503,
          "BILLING_UNAVAILABLE",
          "Não foi possível validar sua assinatura. Tente novamente em instantes."
        );
      }
    }
  }

  await db.$transaction(async (tx) => {
    const store = await tx.store.findUnique({
      where: { id: context.storeId },
      select: {
        onboardingCompletedAt: true,
        trialStartedAt: true,
        subscription: { select: { status: true, trialUsedAt: true } },
      },
    });

    if (!store) throw new AppError(404, "NOT_FOUND", "Loja não encontrada.");

    if (!store.onboardingCompletedAt)
      throw new AppError(409, "ONBOARDING", "Conclua a configuração da loja antes do trial.");

    if (
      store.trialStartedAt ||
      store.subscription?.trialUsedAt ||
      (store.subscription?.status && ACTIVE_STATUSES.has(store.subscription.status))
    )
      throw new AppError(409, "TRIAL_UNAVAILABLE", "O trial desta loja já foi utilizado.");

    await tx.store.update({
      where: { id: context.storeId },
      data: { signupPlan: "PROFESSIONAL", trialStartedAt: new Date() },
    });
  });
}

export async function processStripeEvent(event: Stripe.Event, options?: BillingLifecycleOptions) {
  let subscription: Stripe.Subscription | null = null;

  if (event.type.startsWith("customer.subscription.")) {
    subscription = event.data.object as Stripe.Subscription;
  } else if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
    const invoice = event.data.object as Stripe.Invoice;
    const reference = invoice.parent?.subscription_details?.subscription;

    if (reference) {
      subscription =
        typeof reference === "string"
          ? await getStripe().subscriptions.retrieve(reference)
          : reference;
    }
  } else if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    const reference = session.subscription;

    if (reference) {
      subscription =
        typeof reference === "string"
          ? await getStripe().subscriptions.retrieve(reference)
          : reference;
    }
  }

  let analyticsEvents: BillingAnalyticsEvent[];

  try {
    analyticsEvents = await db.$transaction(async (tx) => {
      await tx.stripeWebhookEvent.create({ data: { id: event.id, type: event.type } });

      if (!subscription) return [];

      const stripeCustomerId = customerId(subscription.customer);
      const before = await tx.storeSubscription.findUnique({
        where: { stripeCustomerId },
        select: {
          storeId: true,
          plan: true,
          status: true,
          cancelAtPeriodEnd: true,
          store: {
            select: {
              members: {
                where: { role: "OWNER" },
                orderBy: { createdAt: "asc" },
                select: { userId: true },
                take: 1,
              },
            },
          },
        },
      });

      const storeId = await applyStripeSubscription(tx, subscription);

      if (storeId) {
        await tx.stripeWebhookEvent.update({ where: { id: event.id }, data: { storeId } });
      }

      const userId = before?.store.members[0]?.userId;

      if (!storeId || !before || !userId) return [];

      const next = subscriptionData(subscription);
      const paidPlan = paidBillingPlanSchema.safeParse(next.plan ?? before.plan);

      if (!paidPlan.success) return [];

      const events: BillingAnalyticsEvent[] = [];
      const started =
        ANALYTICS_STARTED_STATUSES.has(next.status) &&
        (!before.status ||
          !ANALYTICS_STARTED_STATUSES.has(before.status) ||
          before.plan !== next.plan);

      if (started && (next.status === "ACTIVE" || next.status === "TRIALING")) {
        events.push({
          type: "subscription_started",
          storeId,
          userId,
          plan: paidPlan.data,
          billingStatus: next.status,
        });
      }

      const cancelledImmediately =
        ANALYTICS_CANCELLED_STATUSES.has(next.status) &&
        (!before.status || !ANALYTICS_CANCELLED_STATUSES.has(before.status)) &&
        !before.cancelAtPeriodEnd;
      const cancellationScheduled = !before.cancelAtPeriodEnd && next.cancelAtPeriodEnd;

      if (cancelledImmediately || cancellationScheduled) {
        events.push({
          type: "subscription_cancelled",
          storeId,
          userId,
          plan: paidPlan.data,
          effectiveImmediately: cancelledImmediately,
        });
      }

      return events;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return;

    throw error;
  }

  const analytics = billingLifecycleAnalytics(options);

  for (const analyticsEvent of analyticsEvents) {
    try {
      if (analyticsEvent.type === "subscription_started") {
        await analytics.subscriptionStarted(
          { distinctId: analyticsEvent.userId },
          {
            storeId: analyticsEvent.storeId,
            plan: analyticsEvent.plan,
            billingStatus: analyticsEvent.billingStatus,
          }
        );
      } else {
        await analytics.subscriptionCancelled(
          { distinctId: analyticsEvent.userId },
          {
            storeId: analyticsEvent.storeId,
            plan: analyticsEvent.plan,
            effectiveImmediately: analyticsEvent.effectiveImmediately,
          }
        );
      }
    } catch (error) {
      logger.warn(
        { err: error, event: analyticsEvent.type },
        "Falha ao registrar evento de billing no analytics."
      );
    }
  }
}
