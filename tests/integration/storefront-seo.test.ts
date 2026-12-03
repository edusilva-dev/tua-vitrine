import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/server/db";
import type { ProductInput } from "@/modules/catalog/contracts";
import {
  archiveProduct,
  findPublishedProduct,
  saveProduct,
} from "@/modules/catalog/server/service";
import { createStore, listPublicStoreSlugs } from "@/modules/stores/server/service";

const url = new URL(process.env.DATABASE_URL ?? "http://invalid");

if (!["localhost", "127.0.0.1", "db"].includes(url.hostname) || url.pathname !== "/tuavitrine_test")
  throw new Error("Testes de integração exigem banco local isolado tuavitrine.");

const run = randomUUID().slice(0, 8);
let storeId = "";
let otherStoreId = "";
const input = (name: string): ProductInput => ({
  name,
  description: "Produto para SEO.",
  priceCents: 2500,
  discountPriceCents: null,
  priceStartsAt: false,
  available: true,
  categoryName: "",
  assetIds: [],
  variations: [],
  variants: [],
});

beforeAll(async () => {
  storeId = (await createStore({ name: "SEO ativa", slug: `seo-active-${run}` })).id;
  otherStoreId = (await createStore({ name: "SEO rascunho", slug: `seo-draft-${run}` })).id;
  await db.store.update({
    where: { id: storeId },
    data: { status: "ACTIVE", whatsapp: "+5511999999999", onboardingCompletedAt: new Date() },
  });
});
afterAll(async () => {
  await db.store.deleteMany({ where: { id: { in: [storeId, otherStoreId].filter(Boolean) } } });
  await db.$disconnect();
});
describe("SEO da vitrine", () => {
  test("sitemap lista somente lojas publicadas", async () => {
    const slugs = (await listPublicStoreSlugs()).map((store) => store.slug);

    expect(slugs).toContain(`seo-active-${run}`);
    expect(slugs).not.toContain(`seo-draft-${run}`);
  });
  test("link de produto só resolve produto publicado, ativo e da própria loja", async () => {
    const published = await saveProduct({ storeId }, input("Publicado"));
    const hidden = await saveProduct({ storeId }, input("Oculto"));
    const archived = await saveProduct({ storeId }, input("Arquivado"));

    await db.product.update({ where: { id: published.id }, data: { published: true } });
    await db.product.update({ where: { id: hidden.id }, data: { published: false } });
    await db.product.update({ where: { id: archived.id }, data: { published: true } });
    await archiveProduct({ storeId }, archived.id);

    expect((await findPublishedProduct({ storeId }, published.id))?.name).toBe("Publicado");
    expect(await findPublishedProduct({ storeId }, hidden.id)).toBeNull();
    expect(await findPublishedProduct({ storeId }, archived.id)).toBeNull();
    expect(await findPublishedProduct({ storeId: otherStoreId }, published.id)).toBeNull();
    expect(await findPublishedProduct({ storeId }, "nao-e-uuid")).toBeNull();
  });
});
