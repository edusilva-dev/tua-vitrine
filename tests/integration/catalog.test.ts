import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/server/db";
import { getMetrics, recordEvent, setLike } from "@/modules/analytics/server/service";
import type { ProductInput } from "@/modules/catalog/contracts";
import {
  archiveProduct,
  archiveProducts,
  getProduct,
  listCategories,
  listProductOptionFilters,
  listProducts,
  listProductsByIds,
  reorderCategories,
  saveProduct,
} from "@/modules/catalog/server/service";
import { createStore, saveIdentity, saveWhatsapp } from "@/modules/stores/server/service";
import { createMerchantLifecycleRecorder } from "../helpers/merchant-lifecycle";
import { storeIdentity } from "../helpers/store-profile";

const url = new URL(process.env.DATABASE_URL ?? "http://invalid");

if (!["localhost", "127.0.0.1", "db"].includes(url.hostname) || url.pathname !== "/tuavitrine_test")
  throw new Error("Testes de integração exigem banco local isolado tuavitrine.");

const run = randomUUID().slice(0, 8);
let storeId = "";
let otherStoreId = "";
let sessionId = "";
const input = (name = "Caneca artesanal"): ProductInput => ({
  name,
  description: "Cerâmica produzida à mão.",
  priceCents: 4500,
  discountPriceCents: 3900,
  priceStartsAt: true,
  available: true,
  categoryName: "Cerâmica",
  assetIds: [],
  variations: [],
  variants: [
    {
      label: "Areia",
      options: { Cor: "Areia" },
      priceCents: 4500,
      discountPriceCents: 3900,
      available: true,
    },
    {
      label: "Azul",
      options: { Cor: "Azul" },
      priceCents: 4900,
      discountPriceCents: null,
      available: false,
    },
  ],
});

beforeAll(async () => {
  const first = await createStore({
    ...storeIdentity,
    name: "Teste integração A",
    slug: `integration-a-${run}`,
  });
  const second = await createStore({
    ...storeIdentity,
    name: "Teste integração B",
    slug: `integration-b-${run}`,
  });

  storeId = first.id;
  otherStoreId = second.id;
  await saveWhatsapp({ storeId }, { whatsapp: "+5511999999999" });
  await saveWhatsapp({ storeId: otherStoreId }, { whatsapp: "+5511988888888" });
  sessionId = (
    await db.anonymousSession.create({
      data: { tokenHash: randomUUID(), expiresAt: new Date(Date.now() + 86400000) },
    })
  ).id;
});
afterAll(async () => {
  if (sessionId) await db.anonymousSession.deleteMany({ where: { id: sessionId } });

  await db.store.deleteMany({ where: { id: { in: [storeId, otherStoreId].filter(Boolean) } } });
  await db.$disconnect();
});
describe("Catálogo e isolamento real PostgreSQL", () => {
  test("CRUD, preço final das variantes, categorias e arquivamento", async () => {
    const created = await saveProduct({ storeId }, input());

    expect(created.variants).toHaveLength(2);
    expect(created.discountPriceCents).toBe(3900);
    expect(created.priceStartsAt).toBe(true);
    expect(created.variants.find((variant) => variant.label === "Areia")?.discountPriceCents).toBe(
      3900
    );
    expect(created.variants.find((variant) => variant.label === "Azul")?.priceCents).toBe(4900);
    expect(created.category?.name).toBe("Cerâmica");
    const edited = await saveProduct(
      { storeId },
      { ...input("Caneca editada"), variants: created.variants },
      created.id
    );

    expect(edited.variants.map((variant) => variant.id).sort()).toEqual(
      created.variants.map((variant) => variant.id).sort()
    );
    expect(
      (await listProducts({ storeId }, { q: "editada" })).data.some(
        (product) => product.id === created.id
      )
    ).toBe(true);

    // A busca também acha pela categoria e pela descrição, sem diferenciar maiúsculas.
    for (const q of ["cerâmica", "CERÂMICA", "produzida à mão"]) {
      expect(
        (await listProducts({ storeId }, { q })).data.some((product) => product.id === created.id)
      ).toBe(true);
    }

    expect(
      (await listProducts({ storeId: otherStoreId }, { q: "cerâmica" })).data.some(
        (product) => product.id === created.id
      )
    ).toBe(false);
    expect(
      (await listProducts({ storeId }, { variants: { Cor: "Areia" } })).data.some(
        (product) => product.id === created.id
      )
    ).toBe(true);
    expect(
      (await listProducts({ storeId }, { variants: { Cor: "Azul" } })).data.some(
        (product) => product.id === created.id
      )
    ).toBe(false);
    expect(await listProductOptionFilters({ storeId })).toContainEqual({
      name: "Cor",
      values: ["Areia"],
    });
    await archiveProduct({ storeId }, created.id);
    expect(await listProductsByIds({ storeId }, [created.id])).toEqual([]);
    await expect(getProduct({ storeId }, created.id)).rejects.toThrow("Produto não encontrado.");
  });
  test("não lê, modifica ou arquiva produto de outra loja", async () => {
    const product = await saveProduct({ storeId }, input("Isolado"));

    await expect(getProduct({ storeId: otherStoreId }, product.id)).rejects.toThrow();
    await expect(
      saveProduct({ storeId: otherStoreId }, input("Invadido"), product.id)
    ).rejects.toThrow();
    await expect(archiveProduct({ storeId: otherStoreId }, product.id)).rejects.toThrow();
    expect(await listProductsByIds({ storeId: otherStoreId }, [product.id])).toEqual([]);
    expect((await getProduct({ storeId }, product.id)).name).toBe("Isolado");
  });
  test("arquiva produtos em lote de forma atômica e isolada por loja", async () => {
    const first = await saveProduct({ storeId }, input("Lote um"));
    const second = await saveProduct({ storeId }, input("Lote dois"));
    const preserved = await saveProduct({ storeId }, input("Fora do lote"));
    const foreign = await saveProduct({ storeId: otherStoreId }, input("Outra loja"));
    const exclusiveAsset = await db.asset.create({
      data: {
        storeId,
        storageKey: `${randomUUID()}.webp`,
        mime: "image/webp",
        bytes: 1,
        width: 1,
        height: 1,
      },
    });
    const sharedAsset = await db.asset.create({
      data: {
        storeId,
        storageKey: `${randomUUID()}.webp`,
        mime: "image/webp",
        bytes: 1,
        width: 1,
        height: 1,
      },
    });

    await db.productImage.createMany({
      data: [
        { storeId, productId: first.id, assetId: exclusiveAsset.id, position: 0 },
        { storeId, productId: second.id, assetId: sharedAsset.id, position: 0 },
        { storeId, productId: preserved.id, assetId: sharedAsset.id, position: 0 },
      ],
    });

    expect(await archiveProducts({ storeId }, { productIds: [first.id, second.id] })).toEqual({
      archived: 2,
    });
    expect(await listProductsByIds({ storeId }, [first.id, second.id])).toEqual([]);
    expect((await getProduct({ storeId }, preserved.id)).name).toBe("Fora do lote");
    expect(await db.asset.findUnique({ where: { id: exclusiveAsset.id } })).toBeNull();
    expect(await db.asset.findUnique({ where: { id: sharedAsset.id } })).not.toBeNull();
    expect(await db.productImage.count({ where: { productId: preserved.id } })).toBe(1);

    await expect(
      archiveProducts({ storeId }, { productIds: [preserved.id, foreign.id] })
    ).rejects.toThrow("Um ou mais produtos não foram encontrados.");
    expect((await getProduct({ storeId }, preserved.id)).name).toBe("Fora do lote");
  });
  test("ordena categorias e aplica a mesma sequência aos produtos", async () => {
    await saveProduct({ storeId }, { ...input("Camiseta"), categoryName: "Camisas" });
    await saveProduct({ storeId }, { ...input("Tênis"), categoryName: "Tênis" });
    const categories = await listCategories({ storeId });
    const orderedIds = [...categories].reverse().map(({ id }) => id);

    await reorderCategories({ storeId }, { categoryIds: orderedIds });

    expect((await listCategories({ storeId })).map(({ id }) => id)).toEqual(orderedIds);
    const products = (await listProducts({ storeId })).data;
    const positions = products
      .map((product) => product.category?.position)
      .filter((position): position is number => position !== undefined);

    expect(positions).toEqual([...positions].sort((first, second) => first - second));
  });
  test("FKs compostas recusam categoria, logo, variante/opção e idempotência cruzadas", async () => {
    const first = await saveProduct({ storeId }, input("Primeiro"));
    const second = await saveProduct({ storeId: otherStoreId }, input("Segundo"));

    await expect(
      Promise.resolve(
        db.product.update({
          where: { id: first.id },
          data: { categoryId: second.category?.id ?? "" },
        })
      )
    ).rejects.toThrow();
    const asset = await db.asset.create({
      data: {
        storeId: otherStoreId,
        storageKey: `${randomUUID()}.webp`,
        mime: "image/webp",
        bytes: 10,
        width: 1,
        height: 1,
      },
    });

    await expect(
      Promise.resolve(db.store.update({ where: { id: storeId }, data: { logoAssetId: asset.id } }))
    ).rejects.toThrow();
    await expect(
      Promise.resolve(
        db.idempotency.create({
          data: { storeId, productId: second.id, key: randomUUID(), requestHash: "x" },
        })
      )
    ).rejects.toThrow();
    const option = await db.productOption.findFirstOrThrow({ where: { productId: second.id } });
    const value = await db.productOptionValue.findFirstOrThrow({ where: { optionId: option.id } });

    await expect(
      Promise.resolve(
        db.variantOptionValue.create({
          data: {
            storeId,
            productId: first.id,
            variantId: first.variants[0]?.id ?? "",
            optionId: option.id,
            valueId: value.id,
          },
        })
      )
    ).rejects.toThrow();
  });
  test("rollback completo quando variante inválida é detectada após update", async () => {
    const created = await saveProduct({ storeId }, input("Original"));
    const count = await db.product.count({ where: { storeId } });

    await expect(
      saveProduct(
        { storeId },
        {
          ...input("Nome que não deve salvar"),
          variants: [{ ...input().variants[0], id: randomUUID() }],
        },
        created.id
      )
    ).rejects.toThrow();
    expect((await getProduct({ storeId }, created.id)).name).toBe("Original");
    expect(await db.product.count({ where: { storeId } })).toBe(count);
    expect((await getProduct({ storeId }, created.id)).variants).toHaveLength(2);
  });
  test("idempotência concorrente cria exatamente um produto", async () => {
    const key = randomUUID();
    const payload = { ...input("Idempotente"), categoryName: "" };
    const [first, second] = await Promise.all([
      saveProduct({ storeId }, payload, undefined, key),
      saveProduct({ storeId }, payload, undefined, key),
    ]);

    expect(first.id).toBe(second.id);
    expect(await db.product.count({ where: { storeId, name: "Idempotente" } })).toBe(1);
    await expect(
      saveProduct({ storeId }, input("Outro payload"), undefined, key)
    ).rejects.toThrow();
  });
  test("emite eventos somente para criação, publicação e exclusão confirmadas", async () => {
    const draft = await createStore({
      ...storeIdentity,
      name: "Ciclo de analytics",
      slug: `analytics-${run}`,
      signupPlan: "ESSENTIAL",
    });
    const context = { storeId: draft.id, userId: `merchant-${run}` };
    const lifecycle = createMerchantLifecycleRecorder();
    const options = { analytics: lifecycle.analytics };
    const key = randomUUID();

    try {
      await saveWhatsapp(context, { whatsapp: "+5511977777777" });
      const first = await saveProduct(context, input("Primeiro evento"), undefined, key, options);

      await saveProduct(context, input("Primeiro evento"), undefined, key, options);
      await saveProduct(context, input("Produto editado"), first.id, undefined, options);
      const second = await saveProduct(
        context,
        input("Segundo evento"),
        undefined,
        randomUUID(),
        options
      );

      await archiveProduct(context, first.id, options);
      await archiveProducts(context, { productIds: [second.id] }, options);

      expect(lifecycle.calls).toEqual([
        {
          event: "product_created",
          distinctId: context.userId,
          input: {
            storeId: draft.id,
            productId: first.id,
            creationMethod: "manual",
            isFirstProduct: true,
          },
        },
        {
          event: "store_published",
          distinctId: context.userId,
          input: { storeId: draft.id, plan: "ESSENTIAL", productCount: 1 },
        },
        {
          event: "product_created",
          distinctId: context.userId,
          input: {
            storeId: draft.id,
            productId: second.id,
            creationMethod: "manual",
            isFirstProduct: false,
          },
        },
        {
          event: "product_deleted",
          distinctId: context.userId,
          input: { storeId: draft.id, productCount: 1, operation: "single" },
        },
        {
          event: "product_deleted",
          distinctId: context.userId,
          input: { storeId: draft.id, productCount: 1, operation: "bulk" },
        },
      ]);
    } finally {
      await db.store.delete({ where: { id: draft.id } });
    }
  });
  test("slug normalizado único e publicação bloqueia alteração do endereço", async () => {
    const draft = await createStore({
      ...storeIdentity,
      name: "Loja temporária",
      slug: `Acentuação-${run}`,
    });

    try {
      expect(draft.slug).toBe(`acentuacao-${run}`);
      await expect(
        createStore({ ...storeIdentity, name: "Duplicada", slug: draft.slug })
      ).rejects.toThrow();
    } finally {
      await db.store.delete({ where: { id: draft.id } });
    }

    await expect(
      saveIdentity(
        { storeId },
        { ...storeIdentity, name: "Outro nome", slug: `slug-alterado-${run}` }
      )
    ).rejects.toThrow();
  });
  test("eventos deduplicados e likes idempotentes reversíveis", async () => {
    const product = await saveProduct({ storeId }, input("Métricas"));
    const eventId = randomUUID();
    const baseline = await getMetrics({ storeId });

    await recordEvent({ storeId }, sessionId, { eventId, type: "STORE_VIEW" });
    await recordEvent({ storeId }, sessionId, { eventId, type: "STORE_VIEW" });
    await recordEvent({ storeId }, sessionId, {
      eventId: randomUUID(),
      type: "PRODUCT_VIEW",
      productId: product.id,
    });
    await recordEvent({ storeId }, sessionId, {
      eventId: randomUUID(),
      type: "PRODUCT_VIEW",
      productId: product.id,
    });
    await setLike({ storeId }, sessionId, product.id, true);
    await setLike({ storeId }, sessionId, product.id, true);
    const metrics = await getMetrics({ storeId });

    expect(metrics.impressions).toBe(baseline.impressions + 1);
    expect(metrics.productViews).toBe(baseline.productViews + 1);
    expect(metrics.totalLikes).toBe(baseline.totalLikes + 1);
    await setLike({ storeId }, sessionId, product.id, false);
    expect((await getMetrics({ storeId })).totalLikes).toBe(baseline.totalLikes);
    await expect(
      recordEvent({ storeId: otherStoreId }, sessionId, {
        eventId: randomUUID(),
        type: "PRODUCT_VIEW",
        productId: product.id,
      })
    ).rejects.toThrow();
  });
  test("página fora do alcance devolve lista vazia em vez de erro", async () => {
    for (const page of [1e30, Number.MAX_SAFE_INTEGER, 1_001]) {
      const result = await listProducts({ storeId }, { page }, { publishedOnly: true });

      expect(result.data).toEqual([]);
      expect(result.pagination.page).toBe(1_000);
    }
  });
  test("preço negativo é rejeitado pelo banco", async () => {
    const product = await saveProduct({ storeId }, input("Preço"));

    await expect(
      Promise.resolve(db.product.update({ where: { id: product.id }, data: { priceCents: -1 } }))
    ).rejects.toThrow();
  });
});
