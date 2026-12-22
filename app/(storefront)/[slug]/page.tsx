import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buildStorefrontMetadata } from "@/modules/storefront/metadata";
import { productIdFromParams } from "@/modules/storefront/product-link";
import { getPublicStorefront } from "@/modules/storefront/server/cache";
import {
  loadPublishedProduct,
  parseStorefrontFilters,
  StorefrontPage,
} from "@/modules/storefront/server-page";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const storefront = await getPublicStorefront(slug);

  if (!storefront) return {};

  const { store } = storefront;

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

  return buildStorefrontMetadata({
    store,
    product,
    page: filters.page ?? 1,
    filtered,
    highlights: product ? [] : storefront.highlights,
  });
}

export default async function PublicStorePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const storefront = await getPublicStorefront(slug);

  if (!storefront) notFound();

  const { store, plan, sections } = storefront;

  return (
    <StorefrontPage
      store={store}
      sections={sections}
      searchParams={searchParams}
      plan={plan}
      showFreeBranding={plan === "FREE"}
    />
  );
}
