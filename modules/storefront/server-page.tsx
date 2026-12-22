import { cache } from "react";
import type { BillingPlan } from "@/modules/billing/contracts";
import { type ProductFilters, parseVariantFilters } from "@/modules/catalog/contracts";
import { findPublishedProduct, listProducts } from "@/modules/catalog/server/service";
import type { StoreDTO } from "@/modules/stores/contracts";
import { Storefront } from "./components/storefront";
import { productIdFromParams } from "./product-link";
import { listPublicProducts, type loadStorefrontSections } from "./server/cache";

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
  sections,
  searchParams,
  plan,
  preview = false,
  showFreeBranding = false,
}: {
  store: StoreDTO;
  sections: Awaited<ReturnType<typeof loadStorefrontSections>>;
  searchParams: Promise<StorefrontParams>;
  plan: BillingPlan;
  preview?: boolean;
  showFreeBranding?: boolean;
}) {
  const params = await searchParams;
  const filters = parseStorefrontFilters(params);
  const productId = productIdFromParams(params);
  const { promotion, categories, optionFilters } = sections;
  const promotionActive = params.campaign === "1" && Boolean(promotion);
  const productIds = promotionActive ? promotion?.productIds : undefined;
  const [catalog, initialProduct] = await Promise.all([
    preview
      ? listProducts({ storeId: store.id }, filters, {
          publishedOnly: true,
          ...(productIds ? { productIds } : {}),
        })
      : listPublicProducts(store, filters, productIds),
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
