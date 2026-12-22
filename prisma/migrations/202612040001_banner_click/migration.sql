ALTER TABLE "MetricEvent" DROP CONSTRAINT "MetricEvent_type";
ALTER TABLE "MetricEvent" ADD CONSTRAINT "MetricEvent_type" CHECK (("type" IN ('STORE_VIEW', 'WHATSAPP_CLICK', 'CAMPAIGN_VIEW', 'BANNER_CLICK') AND "productId" IS NULL) OR ("type" = 'PRODUCT_VIEW' AND "productId" IS NOT NULL));
