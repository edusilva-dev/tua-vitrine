ALTER TABLE "PromotionCampaign" ADD COLUMN "startedAt" TIMESTAMP(3), ADD COLUMN "endedAt" TIMESTAMP(3);

-- Campanhas que já estão no ar começam a ser medidas a partir desta versão.
UPDATE "PromotionCampaign" SET "startedAt" = CURRENT_TIMESTAMP WHERE "active";

ALTER TABLE "MetricEvent" DROP CONSTRAINT "MetricEvent_type";
ALTER TABLE "MetricEvent" ADD CONSTRAINT "MetricEvent_type" CHECK (("type" IN ('STORE_VIEW', 'WHATSAPP_CLICK', 'CAMPAIGN_VIEW') AND "productId" IS NULL) OR ("type" = 'PRODUCT_VIEW' AND "productId" IS NOT NULL));
