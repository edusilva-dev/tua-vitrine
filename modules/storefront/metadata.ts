import type { Metadata } from "next";
import type { AssetDTO, ProductDTO } from "@/modules/catalog/contracts";
import type { StoreDTO } from "@/modules/stores/contracts";
import { productHref } from "./product-link";

const DESCRIPTION_LIMIT = 160;

function summarize(text: string): string {
  const normalized = text.replace(/\s+/g, " ").trim();

  if (normalized.length <= DESCRIPTION_LIMIT) return normalized;

  return `${normalized.slice(0, DESCRIPTION_LIMIT - 1).trimEnd()}…`;
}

export function buildStorefrontMetadata({
  store,
  product = null,
  page = 1,
  filtered = false,
}: {
  store: StoreDTO;
  product?: ProductDTO | null;
  page?: number;
  filtered?: boolean;
}): Metadata {
  const basePath = `/${store.slug}`;
  let canonical = basePath;

  if (product) canonical = productHref(basePath, product.id);
  else if (page > 1 && !filtered) canonical = `${basePath}?page=${page}`;

  const title = product ? `${product.name} | ${store.name}` : store.name;
  const description = summarize(
    product
      ? product.description || `${product.name} na vitrine ${store.name}. Peça pelo WhatsApp.`
      : store.customization.tagline ||
          `Conheça os produtos de ${store.name} e faça seu pedido pelo WhatsApp.`
  );
  const productImage = product?.images[0] ?? null;
  const image: AssetDTO | null = productImage ?? store.logo;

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
      ...(image
        ? { images: [{ url: image.url, width: image.width, height: image.height, alt: title }] }
        : {}),
    },
    twitter: {
      card: productImage ? "summary_large_image" : "summary",
      title,
      description,
      ...(image ? { images: [image.url] } : {}),
    },
  };
}
