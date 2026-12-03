import { describe, expect, test } from "bun:test";
import { buildRobots } from "@/lib/server/robots";
import type { ProductDTO } from "@/modules/catalog/contracts";
import { buildStorefrontMetadata } from "@/modules/storefront/metadata";
import { productHref, productIdFromParams } from "@/modules/storefront/product-link";
import type { StoreDTO } from "@/modules/stores/contracts";
import { emptyStoreProfile } from "../helpers/store-profile";

const store: StoreDTO = {
  ...emptyStoreProfile,
  id: "8f7c1d1e-7a43-4a5e-9e0b-2d7e1d2f4a10",
  name: "Ateliê Flor",
  slug: "atelie-flor",
  whatsapp: "+5511999999999",
  status: "ACTIVE",
  signupPlan: "FREE",
  primaryColor: "#2563eb",
  template: "grid",
  catalogGrouping: "continuous",
  logo: { id: "logo", url: "https://assets.example/logo.webp", width: 256, height: 256 },
  customization: { version: 1, tagline: "" },
  onboardingStep: 4,
  url: "https://vitrine.example/atelie-flor",
};

const product: ProductDTO = {
  id: "3b0f8f53-8c1c-4f39-8f7e-4a5a1d2c3b4e",
  storeId: store.id,
  name: "Vaso de cerâmica",
  description: "Feito à mão. ".repeat(30),
  priceCents: 8900,
  discountPriceCents: null,
  priceStartsAt: false,
  available: true,
  published: true,
  category: null,
  images: [{ id: "img", url: "https://assets.example/vaso.webp", width: 1200, height: 1200 }],
  variations: [],
  variants: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("links de produto", () => {
  test("gera e lê o parâmetro produto", () => {
    expect(productHref("/atelie-flor", product.id)).toBe(`/atelie-flor?produto=${product.id}`);
    expect(productIdFromParams({ produto: product.id })).toBe(product.id);
    expect(productIdFromParams({ produto: ["a", "b"] })).toBeNull();
    expect(productIdFromParams({ produto: "" })).toBeNull();
  });
});

describe("metadados da vitrine", () => {
  test("usa o nome da loja, descrição padrão, logo e canonical da vitrine", () => {
    const metadata = buildStorefrontMetadata({ store });

    expect(metadata.title).toEqual({ absolute: "Ateliê Flor" });
    expect(metadata.description).toContain("Ateliê Flor");
    expect(metadata.alternates?.canonical).toBe("/atelie-flor");
    expect(metadata.openGraph?.images).toEqual([
      { url: "https://assets.example/logo.webp", width: 256, height: 256, alt: "Ateliê Flor" },
    ]);
  });
  test("usa o slogan quando a loja tem um", () => {
    const metadata = buildStorefrontMetadata({
      store: { ...store, customization: { version: 1, tagline: "Cerâmica feita à mão" } },
    });

    expect(metadata.description).toBe("Cerâmica feita à mão");
  });
  test("filtros apontam para a vitrine e paginação mantém a página", () => {
    expect(buildStorefrontMetadata({ store, page: 2, filtered: true }).alternates?.canonical).toBe(
      "/atelie-flor"
    );
    expect(buildStorefrontMetadata({ store, page: 3 }).alternates?.canonical).toBe(
      "/atelie-flor?page=3"
    );
  });
  test("produto compartilhado gera título, imagem e descrição curta", () => {
    const metadata = buildStorefrontMetadata({ store, product });

    expect(metadata.title).toEqual({ absolute: "Vaso de cerâmica | Ateliê Flor" });
    expect(metadata.alternates?.canonical).toBe(`/atelie-flor?produto=${product.id}`);
    expect(metadata.description?.length).toBeLessThanOrEqual(160);
    expect(metadata.description?.endsWith("…")).toBe(true);
    expect(metadata.openGraph?.images).toEqual([
      {
        url: "https://assets.example/vaso.webp",
        width: 1200,
        height: 1200,
        alt: "Vaso de cerâmica | Ateliê Flor",
      },
    ]);
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
  });
});

describe("descrição e imagem da vitrine sem personalização", () => {
  test("usa categorias ou produtos reais na descrição", () => {
    const metadata = buildStorefrontMetadata({
      store,
      highlights: ["Vasos", "Cerâmica", "Decoração"],
    });

    expect(metadata.description).toBe(
      "Ateliê Flor: Vasos, Cerâmica e Decoração. Escolha seus produtos e faça o pedido pelo WhatsApp."
    );
  });
  test("slogan tem prioridade sobre os destaques", () => {
    const metadata = buildStorefrontMetadata({
      store: { ...store, customization: { version: 1, tagline: "Feito à mão" } },
      highlights: ["Vasos"],
    });

    expect(metadata.description).toBe("Feito à mão");
  });
  test("loja sem logo usa a imagem gerada com o nome da loja", () => {
    const metadata = buildStorefrontMetadata({ store: { ...store, logo: null } });

    expect(metadata.openGraph?.images).toEqual([
      { url: "/og/atelie-flor", width: 1200, height: 630, alt: "Ateliê Flor" },
    ]);
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
  });
});

describe("robots.txt", () => {
  test("produção e self-hosted liberam a vitrine e bloqueiam áreas privadas", () => {
    const robots = buildRobots(
      { VERCEL: "1", VERCEL_ENV: "production" },
      "https://vitrine.example"
    );

    expect(robots.sitemap).toBe("https://vitrine.example/sitemap.xml");
    expect(robots.rules).toMatchObject({ userAgent: "*", allow: "/" });
    expect(JSON.stringify(robots.rules)).toContain("/admin/");
    expect(buildRobots({}, "http://localhost:3000").sitemap).toBe(
      "http://localhost:3000/sitemap.xml"
    );
  });
  test("bloqueios não pegam lojas com slug de mesmo prefixo", () => {
    const rules = buildRobots({}, "https://vitrine.example").rules;
    const disallow = Array.isArray(rules) ? [] : [rules.disallow ?? []].flat();

    expect(disallow).toContain("/vitrine$");
    expect(disallow).not.toContain("/vitrine");
    expect(disallow).not.toContain("/admin");
  });
  test("previews e staging da Vercel não são indexados", () => {
    expect(buildRobots({ VERCEL: "1", VERCEL_ENV: "preview" }, "https://x.example")).toEqual({
      rules: { userAgent: "*", disallow: "/" },
    });
  });
});
