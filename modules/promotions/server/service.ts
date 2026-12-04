import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { StoreContext } from "@/lib/server/context";
import { db } from "@/lib/server/db";
import { AppError } from "@/lib/server/http";
import { assetUrl } from "@/lib/server/storage-adapter";
import { getEntitlements } from "@/modules/billing/server/entitlements";
import {
  type AdminPromotionCampaignDTO,
  CAMPAIGN_ATTRIBUTION_HOURS,
  type PromotionProductChoice,
  type PromotionResultsDTO,
  type PublicPromotionCampaignDTO,
  promotionCampaignInputSchema,
} from "../contracts";

const campaignInclude = {
  products: { orderBy: { position: "asc" as const }, select: { productId: true, position: true } },
  bannerAsset: { select: { id: true, storageKey: true } },
};

export async function getPromotionCampaign(
  context: StoreContext
): Promise<AdminPromotionCampaignDTO | null> {
  const campaign = await db.promotionCampaign.findUnique({
    where: { storeId: context.storeId },
    include: campaignInclude,
  });

  if (!campaign) return null;

  return {
    title: campaign.title,
    description: campaign.description,
    ctaLabel: campaign.ctaLabel,
    active: campaign.active,
    banner: campaign.bannerAsset
      ? { id: campaign.bannerAsset.id, url: assetUrl(campaign.bannerAsset) }
      : null,
    productIds: campaign.products.map((item) => item.productId),
  };
}

export function listPromotionProductChoices(
  context: StoreContext
): Promise<PromotionProductChoice[]> {
  return db.product.findMany({
    where: { storeId: context.storeId, archivedAt: null, published: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
    take: 1000,
  });
}

export async function savePromotionCampaign(
  context: StoreContext,
  input: unknown,
  now = new Date()
): Promise<AdminPromotionCampaignDTO | null> {
  const entitlements = await getEntitlements(context);

  if (!entitlements.canUsePromotionCampaign) {
    throw new AppError(
      403,
      "PLAN_REQUIRED",
      "A campanha promocional está disponível no plano Profissional."
    );
  }

  const values = promotionCampaignInputSchema.parse(input);
  const [productCount, assetCount] = await Promise.all([
    db.product.count({
      where: {
        storeId: context.storeId,
        id: { in: values.productIds },
        archivedAt: null,
        published: true,
      },
    }),
    values.bannerAssetId
      ? db.asset.count({ where: { storeId: context.storeId, id: values.bannerAssetId } })
      : Promise.resolve(1),
  ]);

  if (productCount !== values.productIds.length || assetCount !== 1) {
    throw new AppError(404, "NOT_FOUND", "Produto ou imagem da campanha não encontrado.");
  }

  await db.$transaction(async (tx) => {
    const previous = await tx.promotionCampaign.findUnique({
      where: { storeId: context.storeId },
      select: { active: true },
    });
    const wasActive = previous?.active ?? false;
    // Ativar começa uma contagem nova; desativar encerra a atual e mantém o resultado visível.
    const period = {
      ...(values.active && !wasActive ? { startedAt: now, endedAt: null } : {}),
      ...(!values.active && wasActive ? { endedAt: now } : {}),
    };
    const campaign = await tx.promotionCampaign.upsert({
      where: { storeId: context.storeId },
      create: {
        storeId: context.storeId,
        title: values.title,
        description: values.description,
        ctaLabel: values.ctaLabel,
        active: values.active,
        bannerAssetId: values.bannerAssetId,
        ...period,
      },
      update: {
        title: values.title,
        description: values.description,
        ctaLabel: values.ctaLabel,
        active: values.active,
        bannerAssetId: values.bannerAssetId,
        ...period,
      },
    });

    await tx.promotionCampaignProduct.deleteMany({
      where: { storeId: context.storeId, campaignId: campaign.id },
    });

    if (values.productIds.length) {
      await tx.promotionCampaignProduct.createMany({
        data: values.productIds.map((productId, position) => ({
          storeId: context.storeId,
          campaignId: campaign.id,
          productId,
          position,
        })),
      });
    }
  });

  return getPromotionCampaign(context);
}

// Conta o que cada visitante fez depois de abrir a campanha, dentro do prazo de atribuição.
// Pedidos e vendas consideram somente os itens adicionados ao carrinho dentro da campanha.
export async function getPromotionResults(
  context: StoreContext
): Promise<PromotionResultsDTO | null> {
  const [entitlements, campaign] = await Promise.all([
    getEntitlements(context),
    db.promotionCampaign.findUnique({
      where: { storeId: context.storeId },
      select: { startedAt: true, endedAt: true },
    }),
  ]);

  if (!entitlements.canUsePromotionCampaign || !campaign?.startedAt) return null;

  const period = {
    gte: campaign.startedAt,
    ...(campaign.endedAt ? { lt: campaign.endedAt } : {}),
  };
  const openings = Prisma.sql`
    SELECT "sessionId", "occurredAt"
    FROM "MetricEvent"
    WHERE "storeId" = ${context.storeId}::uuid
      AND type = 'CAMPAIGN_VIEW'
      AND "occurredAt" >= ${campaign.startedAt}
      ${campaign.endedAt ? Prisma.sql`AND "occurredAt" < ${campaign.endedAt}` : Prisma.empty}
  `;
  const attributed = (session: Prisma.Sql, date: Prisma.Sql) => Prisma.sql`
    EXISTS (
      SELECT 1 FROM openings
      WHERE openings."sessionId" = ${session}
        AND ${date} >= openings."occurredAt"
        AND ${date} < openings."occurredAt" + make_interval(hours => ${CAMPAIGN_ATTRIBUTION_HOURS}::int)
    )
  `;
  const [bannerClicks, events, orders] = await Promise.all([
    db.metricEvent.count({
      where: { storeId: context.storeId, type: "BANNER_CLICK", occurredAt: period },
    }),
    db.$queryRaw<
      Pick<PromotionResultsDTO, "visitors" | "productViews" | "whatsappClicks">[]
    >(Prisma.sql`
      WITH openings AS (${openings})
      SELECT
        (SELECT count(DISTINCT "sessionId") FROM openings)::int AS visitors,
        count(*) FILTER (WHERE event.type = 'PRODUCT_VIEW')::int AS "productViews",
        count(*) FILTER (WHERE event.type = 'WHATSAPP_CLICK')::int AS "whatsappClicks"
      FROM "MetricEvent" event
      WHERE event."storeId" = ${context.storeId}::uuid
        AND event.type IN ('PRODUCT_VIEW', 'WHATSAPP_CLICK')
        AND event."occurredAt" >= ${campaign.startedAt}
        AND ${attributed(Prisma.sql`event."sessionId"`, Prisma.sql`event."occurredAt"`)}
    `),
    db.$queryRaw<
      (Pick<PromotionResultsDTO, "orders" | "confirmedOrders"> & { confirmedCents: bigint })[]
    >(Prisma.sql`
      WITH openings AS (${openings})
      SELECT
        count(*)::int AS orders,
        count(*) FILTER (WHERE status IN ('CONFIRMED', 'COMPLETED'))::int AS "confirmedOrders",
        -- O valor final negociado é dividido na proporção dos itens da campanha.
        coalesce(
          sum(
            round(o."finalCents"::numeric * campaign_items.cents / nullif(o."subtotalCents", 0))
          ) FILTER (WHERE status IN ('CONFIRMED', 'COMPLETED')), 0
        )::bigint AS "confirmedCents"
      FROM "Order" o
      JOIN LATERAL (
        SELECT sum(item."unitPriceCents"::bigint * item.quantity) AS cents
        FROM "OrderItem" item
        WHERE item."storeId" = o."storeId" AND item."orderId" = o.id AND item."fromCampaign"
      ) campaign_items ON campaign_items.cents IS NOT NULL
      WHERE o."storeId" = ${context.storeId}::uuid
        AND o."createdAt" >= ${campaign.startedAt}
        AND ${attributed(Prisma.sql`o."sessionId"`, Prisma.sql`o."createdAt"`)}
    `),
  ]);

  return {
    startedAt: campaign.startedAt.toISOString(),
    endedAt: campaign.endedAt?.toISOString() ?? null,
    bannerClicks,
    visitors: events[0]?.visitors ?? 0,
    productViews: events[0]?.productViews ?? 0,
    whatsappClicks: events[0]?.whatsappClicks ?? 0,
    orders: orders[0]?.orders ?? 0,
    confirmedOrders: orders[0]?.confirmedOrders ?? 0,
    confirmedCents: Number(orders[0]?.confirmedCents ?? 0),
  };
}

export async function getPublicPromotionCampaign(
  context: StoreContext
): Promise<PublicPromotionCampaignDTO | null> {
  const entitlements = await getEntitlements(context);

  if (!entitlements.canUsePromotionCampaign) return null;

  const campaign = await db.promotionCampaign.findFirst({
    where: { storeId: context.storeId, active: true },
    include: {
      bannerAsset: true,
      products: {
        where: { product: { archivedAt: null, published: true } },
        orderBy: { position: "asc" },
        select: { productId: true },
      },
    },
  });

  if (!campaign) return null;

  return {
    title: campaign.title,
    description: campaign.description,
    ctaLabel: campaign.ctaLabel,
    bannerUrl: campaign.bannerAsset ? assetUrl(campaign.bannerAsset) : null,
    productIds: campaign.products.map((item) => item.productId),
  };
}
