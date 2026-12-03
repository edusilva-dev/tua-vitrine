import { cache } from "react";
import type { BillingPlan } from "@/modules/billing/contracts";
import { type ProductFilters, parseVariantFilters } from "@/modules/catalog/contracts";
import {
  findPublishedProduct,
  listCategories,
  listProductOptionFilters,
  listProducts,
} from "@/modules/catalog/server/service";
import { getPublicPromotionCampaign } from "@/modules/promotions/server/service";
import type { StoreDTO } from "@/modules/stores/contracts";
import { Storefront } from "./components/storefront";
import { productIdFromParams } from "./product-link";

type StorefrontParams = Record<string, string | string[] | undefined>;

export function parseStorefrontFilters(params: StorefrontParams): ProductFilters {
  const filters: ProductFilters = {};

  if (typeof params.q === "string") filters.q = params.q;

  if (typeof params.category === "string" && params.category !== "all")
    filters.category = params.category;

  if (typeof params.available === "string" && ["true", "false"].includes(params.available))
    filters.available = params.available;

  filters.variants = parseVariantFilters(params.variant);

  filters.page = Math.max(1, Number(typeof params.page === "string" ? params.page : "1") || 1);

  return filters;
}

export const loadPublishedProduct = cache((storeId: string, productId: string) =>
  findPublishedProduct({ storeId }, productId)
);

export async function StorefrontPage({
  store,
  searchParams,
  plan,
  preview = false,
  showFreeBranding = false,
}: {
  store: StoreDTO;
  searchParams: Promise<StorefrontParams>;
  plan: BillingPlan;
  preview?: boolean;
  showFreeBranding?: boolean;
}) {
  const params = await searchParams;
  const filters = parseStorefrontFilters(params);
  const productId = productIdFromParams(params);
  const context = { storeId: store.id };
  const promotion = await getPublicPromotionCampaign(context);
  const promotionActive = params.campaign === "1" && Boolean(promotion);
  const [catalog, categories, optionFilters, initialProduct] = await Promise.all([
    listProducts(context, filters, {
      publishedOnly: true,
      ...(promotionActive && promotion ? { productIds: promotion.productIds } : {}),
    }),
    listCategories(context),
    listProductOptionFilters(context),
    productId ? loadPublishedProduct(store.id, productId) : null,
  ]);

  return (
    <Storefront
      key={store.id}
      store={store}
      catalog={catalog}
      categories={categories}
      optionFilters={optionFilters}
      filters={filters}
      plan={plan}
      preview={preview}
      showFreeBranding={showFreeBranding}
      promotion={promotion}
      promotionActive={promotionActive}
      initialProduct={initialProduct}
    />
  );
}
