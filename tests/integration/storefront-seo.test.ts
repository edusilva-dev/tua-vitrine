import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/server/db";
import type { ProductInput } from "@/modules/catalog/contracts";
import {
  archiveProduct,
  findPublishedProduct,
  listStoreHighlights,
  saveProduct,
} from "@/modules/catalog/server/service";
import { createStore, listPublicStoreSlugs } from "@/modules/stores/server/service";
import { storeIdentity } from "../helpers/store-profile";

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
  storeId = (await createStore({ ...storeIdentity, name: "SEO ativa", slug: `seo-active-${run}` }))
    .id;
  otherStoreId = (
    await createStore({ ...storeIdentity, name: "SEO rascunho", slug: `seo-draft-${run}` })
  ).id;
  await db.store.update({ where: { id: otherStoreId }, data: { whatsapp: "+5511988888888" } });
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
  test("destaques usam categorias com produto visível e isolam lojas", async () => {
    expect(await listStoreHighlights({ storeId: otherStoreId })).toEqual([]);

    const onlyProducts = await saveProduct(
      { storeId: otherStoreId },
      { ...input("Sem categoria"), categoryName: "" }
    );

    await db.product.update({ where: { id: onlyProducts.id }, data: { published: true } });
    expect(await listStoreHighlights({ storeId: otherStoreId })).toEqual(["Sem categoria"]);

    const visible = await saveProduct({ storeId }, { ...input("Vaso"), categoryName: "Vasos" });
    const hidden = await saveProduct(
      { storeId },
      { ...input("Rascunho"), categoryName: "Ocultos" }
    );

    await db.product.update({ where: { id: visible.id }, data: { published: true } });
    await db.product.update({ where: { id: hidden.id }, data: { published: false } });

    const highlights = await listStoreHighlights({ storeId });

    expect(highlights).toContain("Vasos");
    expect(highlights).not.toContain("Ocultos");
    expect(highlights).not.toContain("Sem categoria");
  });
});
