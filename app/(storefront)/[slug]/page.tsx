import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getEntitlements } from "@/modules/billing/server/entitlements";
import { listStoreHighlights } from "@/modules/catalog/server/service";
import { buildStorefrontMetadata } from "@/modules/storefront/metadata";
import { productIdFromParams } from "@/modules/storefront/product-link";
import {
  loadPublishedProduct,
  parseStorefrontFilters,
  StorefrontPage,
} from "@/modules/storefront/server-page";
import { getStoreBySlug } from "@/modules/stores/server/service";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const loadStore = cache(getStoreBySlug);

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const store = await loadStore(slug);

  if (store?.status !== "ACTIVE") return {};

  const productId = productIdFromParams(query);
  const product = productId ? await loadPublishedProduct(store.id, productId) : null;
  const filters = parseStorefrontFilters(query);
  const filtered = Boolean(
    filters.q ||
      filters.category ||
      filters.available ||
      Object.keys(filters.variants ?? {}).length ||
      query.campaign
  );

  const highlights =
    product || store.customization.tagline ? [] : await listStoreHighlights({ storeId: store.id });

  return buildStorefrontMetadata({
    store,
    product,
    page: filters.page ?? 1,
    filtered,
    highlights,
  });
}

export default async function PublicStorePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const store = await loadStore(slug);

  if (store?.status !== "ACTIVE") notFound();

  const entitlements = await getEntitlements({ storeId: store.id });

  return (
    <StorefrontPage
      store={store}
      searchParams={searchParams}
      plan={entitlements.plan}
      showFreeBranding={entitlements.plan === "FREE"}
    />
  );
}
