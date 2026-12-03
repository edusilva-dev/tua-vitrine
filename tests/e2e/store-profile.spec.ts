import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { emptyStoreProfile } from "../helpers/store-profile";
import { fixtures, testDatabase } from "../setup/e2e-fixtures";

const origin = "http://localhost:3100";

async function selectStore(page: Page, storeId: string) {
  await page
    .context()
    .addCookies([
      { name: "tv-local-store", value: storeId, url: origin, httpOnly: true, sameSite: "Strict" },
    ]);
}

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth)
  );
}

test("publica os dados da loja e só mostra a rua com autorização", async ({ page }, testInfo) => {
  const db = testDatabase();

  if (testInfo.project.name === "mobile") await page.setViewportSize({ width: 390, height: 844 });

  try {
    await selectStore(page, fixtures.firstStore);
    await page.goto("/admin/settings");

    const section = page.locator("section", {
      has: page.getByRole("heading", { name: "Onde encontrar sua loja" }),
    });
    const save = page.getByRole("button", { name: "Salvar alterações" });

    await section.getByLabel("Rua e número (opcional)").fill("Rua das Flores, 120");
    await save.click();
    await expect(section.getByText("Informe a cidade.")).toBeVisible();
    await expect(section.getByText("Escolha o estado.")).toBeVisible();

    await section.getByLabel("O que sua loja vende").click();
    await page.getByRole("option", { name: "Alimentos e bebidas" }).click();
    await section.getByLabel("Cidade", { exact: true }).fill("Campinas");
    await section.getByLabel("Estado").click();
    await page.getByRole("option", { name: "São Paulo" }).click();
    await section.getByLabel("Bairro (opcional)").fill("Centro");
    await section
      .getByLabel("Horário de atendimento (opcional)")
      .fill("Seg. a sex., das 9h às 18h");
    await section.getByLabel("Instagram (opcional)").fill("@CafeDeTeste");
    await section.screenshot({ path: testInfo.outputPath("configuracoes.png") });
    await expectNoOverflow(page);
    await save.click();
    await expect(page.getByText("Sua vitrine ganhou um novo visual.")).toBeVisible();

    await page.goto(`/${fixtures.firstSlug}`);
    const location = page.getByRole("region", { name: "Encontre Café de teste" });

    await expect(location).toContainText("Centro, Campinas - SP");
    await expect(location).toContainText("Seg. a sex., das 9h às 18h");
    await expect(location.getByRole("link", { name: /cafedeteste/ })).toHaveAttribute(
      "href",
      "https://www.instagram.com/cafedeteste/"
    );
    await expect(location.getByRole("link", { name: /Ver no mapa/ })).toHaveCount(0);
    expect(await page.content()).not.toContain("Rua das Flores");

    await page.goto("/admin/settings");
    await page.getByRole("switch", { name: "Mostrar rua e número na vitrine" }).click();
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByText("Sua vitrine ganhou um novo visual.")).toBeVisible();

    await page.goto(`/${fixtures.firstSlug}`);
    await expect(location).toContainText("Rua das Flores, 120");
    await expect(location.getByRole("link", { name: /Ver no mapa/ })).toBeVisible();
    await expectNoOverflow(page);
    await page.screenshot({ path: testInfo.outputPath("vitrine.png"), fullPage: true });
  } finally {
    await db.store.update({ where: { id: fixtures.firstStore }, data: emptyStoreProfile });
    await db.$disconnect();
  }
});

test("pede segmento, cidade e estado no cadastro", async ({ page }, testInfo) => {
  const db = testDatabase();
  const storeId = randomUUID();

  if (testInfo.project.name === "mobile") await page.setViewportSize({ width: 390, height: 844 });

  try {
    await db.store.create({
      data: { id: storeId, name: "Loja Perfil", slug: `loja-perfil-${storeId.slice(0, 8)}` },
    });
    await selectStore(page, storeId);
    await page.goto("/admin/onboarding");
    await page.getByRole("button", { name: "Voltar" }).click();

    const next = page.getByRole("button", { name: "Continuar" });

    await next.click();
    await expect(page.getByText("Escolha o que sua loja vende.")).toBeVisible();
    await expect(page.getByText("Informe a cidade.")).toBeVisible();
    await expect(page.getByText("Escolha o estado.")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("cadastro-erros.png"), fullPage: true });

    const segment = page.getByLabel("O que sua loja vende");

    await segment.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("option", { name: "Artesanato" }).press("Enter");
    await page.getByLabel("Cidade", { exact: true }).fill("Campinas");
    await page.getByLabel("Estado").click();
    await page.getByRole("option", { name: "São Paulo" }).click();
    await expectNoOverflow(page);
    await page.screenshot({ path: testInfo.outputPath("cadastro.png"), fullPage: true });
    await next.click();
    await expect(page.getByRole("heading", { name: "Onde a conversa começa." })).toBeVisible();
    expect(await db.store.findUniqueOrThrow({ where: { id: storeId } })).toMatchObject({
      segment: "crafts",
      city: "Campinas",
      state: "SP",
    });
  } finally {
    await db.store.deleteMany({ where: { id: storeId } });
    await db.$disconnect();
  }
});
