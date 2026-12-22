import { describe, expect, test } from "bun:test";
import { isCacheableListing, readWithMaxAge } from "@/modules/storefront/server/cache";

// Rotas de escrita que não mudam o que a vitrine pública mostra.
const unrelatedRoutes = [
  "app/api/admin/assets/route.ts",
  "app/api/admin/context/route.ts",
  "app/api/admin/feedback/route.ts",
  "app/api/admin/orders/[id]/route.ts",
  "app/api/admin/orders/cancel-stale/route.ts",
  "app/api/admin/products/import/preview/route.ts",
  // Cria uma loja em rascunho, ainda fora do ar.
  "app/api/admin/stores/route.ts",
  "app/api/admin/support/route.ts",
  "app/api/billing/checkout/route.ts",
  "app/api/billing/portal/route.ts",
  "app/api/super-admin/stores/[storeId]/actions/resend-verification/route.ts",
  "app/api/super-admin/support/[requestId]/route.ts",
];

describe("cache da vitrine", () => {
  test("nunca entrega dados com mais de um minuto", async () => {
    const read = async () => ({ storedAt: 1_000, value: "guardado" });
    const load = async () => "atual";

    expect(await readWithMaxAge(read, load, () => 61_000)).toBe("guardado");
    expect(await readWithMaxAge(read, load, () => 61_001)).toBe("atual");
  });

  test("guarda a navegação comum e ignora entradas livres do visitante", () => {
    expect(isCacheableListing({})).toBe(true);
    expect(isCacheableListing({ page: 2, variants: {} })).toBe(true);
    expect(isCacheableListing({ q: "vestido" })).toBe(false);
    expect(isCacheableListing({ category: "qualquer" })).toBe(false);
    expect(isCacheableListing({ available: "true" })).toBe(false);
    expect(isCacheableListing({ variants: { Cor: "Azul" } })).toBe(false);
    expect(isCacheableListing({ page: 1.5 })).toBe(false);
    expect(isCacheableListing({ page: 51 })).toBe(false);
  });

  test("toda rota que altera a vitrine invalida o cache em cada método de escrita", async () => {
    const missing: string[] = [];

    for (const area of ["admin", "billing", "super-admin"])
      for await (const file of new Bun.Glob(`app/api/${area}/**/route.ts`).scan(".")) {
        if (unrelatedRoutes.includes(file)) continue;

        const source = await Bun.file(file).text();
        const writes = source.match(/export async function (POST|PUT|PATCH|DELETE)\b/g) ?? [];
        const refreshes = source.match(/await refreshStorefront\(/g) ?? [];

        if (refreshes.length < writes.length) missing.push(file);
      }

    expect(missing).toEqual([]);
  });
});
