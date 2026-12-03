import type { Metadata } from "next";
import type { AssetDTO, ProductDTO } from "@/modules/catalog/contracts";
import type { StoreDTO } from "@/modules/stores/contracts";
import { productHref } from "./product-link";

const DESCRIPTION_LIMIT = 160;
const OG_SIZE = { width: 1200, height: 630 };

function summarize(text: string): string {
  const normalized = text.replace(/\s+/g, " ").trim();

  if (normalized.length <= DESCRIPTION_LIMIT) return normalized;

  return `${normalized.slice(0, DESCRIPTION_LIMIT - 1).trimEnd()}…`;
}

const listFormat = new Intl.ListFormat("pt-BR", { style: "long", type: "conjunction" });

export function formatHighlights(highlights: string[]): string {
  return listFormat.format(highlights);
}

function defaultStoreDescription(store: StoreDTO, highlights: string[]): string {
  if (!highlights.length)
    return `Conheça os produtos de ${store.name} e faça seu pedido pelo WhatsApp.`;

  return `${store.name}: ${formatHighlights(highlights)}. Escolha seus produtos e faça o pedido pelo WhatsApp.`;
}

export function buildStorefrontMetadata({
  store,
  product = null,
  page = 1,
  filtered = false,
  highlights = [],
}: {
  store: StoreDTO;
  product?: ProductDTO | null;
  page?: number;
  filtered?: boolean;
  highlights?: string[];
}): Metadata {
  const basePath = `/${store.slug}`;
  let canonical = basePath;

  if (product) canonical = productHref(basePath, product.id);
  else if (page > 1 && !filtered) canonical = `${basePath}?page=${page}`;

  const title = product ? `${product.name} | ${store.name}` : store.name;
  const description = summarize(
    product
      ? product.description || `${product.name} na vitrine ${store.name}. Peça pelo WhatsApp.`
      : store.customization.tagline || defaultStoreDescription(store, highlights)
  );
  const productImage = product?.images[0] ?? null;
  const image: Pick<AssetDTO, "url" | "width" | "height"> = productImage ??
    store.logo ?? { url: `/og/${store.slug}`, ...OG_SIZE };

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: store.name,
      url: canonical,
      title,
      description,
      images: [{ url: image.url, width: image.width, height: image.height, alt: title }],
    },
    twitter: {
      card: productImage || !store.logo ? "summary_large_image" : "summary",
      title,
      description,
      images: [image.url],
    },
  };
}
