import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { cache } from "react";
import type { StoreContext } from "@/lib/server/context";
import { db } from "@/lib/server/db";
import { logger } from "@/lib/server/logger";
import { getEntitlements } from "@/modules/billing/server/entitlements";
import type { ProductFilters, ProductListDTO } from "@/modules/catalog/contracts";
import {
  listCategories,
  listProductOptionFilters,
  listProducts,
  listStoreHighlights,
} from "@/modules/catalog/server/service";
import { getPublicPromotionCampaign } from "@/modules/promotions/server/service";
import { getStoreBySlug } from "@/modules/stores/server/service";

const REVALIDATE_SECONDS = 30;
const MAX_AGE_MILLISECONDS = 60_000;
const MAX_CACHED_PAGE = 50;
const MAX_SLUG_LENGTH = 100;

type Entry<T> = { storedAt: number; value: T };

const storefrontTag = (slug: string) => `storefront:${slug}`;

/**
 * O Next entrega a entrada vencida enquanto a renova, sem limite de idade. Uma loja pouco visitada
 * mostraria dados de dias atrás (um trial já encerrado, por exemplo), então a idade é conferida aqui.
 */
export async function readWithMaxAge<T>(
  read: () => Promise<Entry<T>>,
  load: () => Promise<T>,
  now = Date.now
): Promise<T> {
  const entry = await read();

  return now() - entry.storedAt <= MAX_AGE_MILLISECONDS ? entry.value : load();
}

function cached<T>(slug: string, key: string[], load: () => Promise<T>): Promise<T> {
  // Desenvolvimento e testes alteram o banco diretamente e precisam ver o resultado na hora.
  if (process.env.NODE_ENV !== "production" || slug.length > MAX_SLUG_LENGTH) return load();

  const read = unstable_cache(
    async (): Promise<Entry<T>> => {
      const storedAt = Date.now();

      return { storedAt, value: await load() };
    },
    ["storefront", slug, ...key],
    { tags: [storefrontTag(slug)], revalidate: REVALIDATE_SECONDS }
  );

  return readWithMaxAge(read, load);
}

export async function loadStorefrontSections(context: StoreContext) {
  const [promotion, categories, optionFilters] = await Promise.all([
    getPublicPromotionCampaign(context),
    listCategories(context),
    listProductOptionFilters(context),
  ]);

  return { promotion, categories, optionFilters };
}

async function loadPublicStorefront(slug: string) {
  const store = await getStoreBySlug(slug);

  if (!store) return null;

  const context = { storeId: store.id };
  const [entitlements, highlights, sections] = await Promise.all([
    getEntitlements(context),
    store.customization.tagline ? [] : listStoreHighlights(context),
    loadStorefrontSections(context),
  ]);

  return { store, plan: entitlements.plan, highlights, sections };
}

export const getPublicStorefront = cache((slug: string) =>
  cached(slug, ["store"], () => loadPublicStorefront(slug))
);

// Busca e filtros vêm do visitante e criariam entradas sem limite; só a navegação comum é guardada.
export function isCacheableListing(filters: ProductFilters): boolean {
  return (
    !filters.q &&
    !filters.category &&
    !filters.available &&
    !Object.keys(filters.variants ?? {}).length &&
    Number.isInteger(filters.page ?? 1) &&
    (filters.page ?? 1) <= MAX_CACHED_PAGE
  );
}

export function listPublicProducts(
  store: { id: string; slug: string },
  filters: ProductFilters,
  productIds?: string[]
): Promise<ProductListDTO> {
  const load = () =>
    listProducts({ storeId: store.id }, filters, {
      publishedOnly: true,
      ...(productIds ? { productIds } : {}),
    });

  if (!isCacheableListing(filters)) return load();

  return cached(
    store.slug,
    ["products", store.id, String(filters.page ?? 1), productIds?.join(",") ?? "all"],
    load
  );
}

/** Chame após qualquer mutação que mude o que a vitrine pública mostra. */
export async function refreshStorefront({ storeId }: StoreContext): Promise<void> {
  try {
    const store = await db.store.findUnique({ where: { id: storeId }, select: { slug: true } });

    if (store) revalidateTag(storefrontTag(store.slug), { expire: 0 });
  } catch (error) {
    // A alteração já foi salva; sem a invalidação, a vitrine se atualiza em até um minuto.
    logger.warn({ err: error, storeId }, "Falha ao invalidar o cache da vitrine.");
  }
}
