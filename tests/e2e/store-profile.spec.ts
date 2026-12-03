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

async function stubPostalCode(page: Page) {
  await page.route("**/api/admin/cep/*", (route) =>
    route.request().url().endsWith("/13015000")
      ? route.fulfill({
          json: {
            data: {
              addressLine: "Rua das Flores",
              neighborhood: "Centro",
              city: "Campinas",
              state: "SP",
            },
          },
        })
      : route.fulfill({
          status: 404,
          json: {
            error: { code: "POSTAL_CODE_NOT_FOUND", message: "Não encontramos esse CEP." },
          },
        })
  );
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
    await stubPostalCode(page);
    await selectStore(page, fixtures.firstStore);
    await page.goto("/admin/settings");

    const section = page.locator("section", {
      has: page.getByRole("heading", { name: "Onde encontrar sua loja" }),
    });
    const identity = page.locator("section", {
      has: page.getByRole("heading", { name: "Identidade da loja" }),
    });
    const save = page.getByRole("button", { name: "Salvar alterações" });
    const showAddress = page.getByRole("switch", { name: "Mostrar rua e número na vitrine" });
    const postalCode = section.getByLabel("CEP", { exact: true });
    const number = section.getByLabel("Número", { exact: true });

    await expect(showAddress).toBeChecked();
    await expect(
      page.getByRole("switch", { name: "Quero aparecer no catálogo de lojas" })
    ).toBeChecked();
    await postalCode.fill("99999999");
    await expect(section.getByText("Não encontramos esse CEP.")).toBeVisible();
    await postalCode.fill("13015000");
    await expect(postalCode).toHaveValue("13015-000");
    await expect(section.getByLabel("Rua", { exact: true })).toHaveValue("Rua das Flores");
    await expect(section.getByLabel("Bairro")).toHaveValue("Centro");
    await expect(section.getByLabel("Cidade")).toHaveValue("Campinas");
    await expect(section.getByLabel("Estado")).toContainText("São Paulo");
    await expect(number).toBeFocused();
    await save.click();
    await expect(section.getByText("Informe o número ou s/n.")).toBeVisible();

    await number.fill("120");
    await section.getByLabel("Complemento (opcional)").fill("Loja 3");
    await section
      .getByLabel("Horário de atendimento (opcional)")
      .fill("Seg. a sex., das 9h às 18h");
    await showAddress.click();
    await identity.getByLabel("O que sua loja vende").click();
    await page.getByRole("option", { name: "Alimentos e bebidas" }).click();
    await identity.getByLabel("Instagram (opcional)").fill("https://exemplo.com/loja");
    await save.click();
    await expect(identity.getByText("Informe só o usuário, por exemplo @sualoja.")).toBeVisible();
    await identity.getByLabel("Instagram (opcional)").fill("@CafeDeTeste");
    await page.screenshot({ path: testInfo.outputPath("configuracoes.png"), fullPage: true });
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
    const hidden = await page.content();

    expect(hidden).not.toContain("Rua das Flores");
    expect(hidden).not.toContain("13015000");

    await page.goto("/admin/settings");
    await showAddress.click();
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByText("Sua vitrine ganhou um novo visual.")).toBeVisible();

    await page.goto(`/${fixtures.firstSlug}`);
    await expect(location).toContainText("Rua das Flores, 120, Loja 3");
    const map = await location.getByRole("link", { name: /Ver no mapa/ }).getAttribute("href");

    expect(new URL(map ?? "").searchParams.get("query")).toBe(
      "Rua das Flores, 120 - Centro, Campinas - SP, 13015-000, Brasil"
    );
    await expectNoOverflow(page);
    await page.screenshot({ path: testInfo.outputPath("vitrine.png"), fullPage: true });
  } finally {
    await db.store.update({
      where: { id: fixtures.firstStore },
      data: { ...emptyStoreProfile, showFullAddress: true, directoryOptIn: true },
    });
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
    await stubPostalCode(page);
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
    await page.getByLabel("CEP", { exact: true }).fill("13015-000");
    await expect(page.getByLabel("Cidade", { exact: true })).toHaveValue("Campinas");
    await expect(page.getByLabel("Estado")).toContainText("São Paulo");
    await expectNoOverflow(page);
    await page.screenshot({ path: testInfo.outputPath("cadastro.png"), fullPage: true });
    await next.click();
    await expect(page.getByRole("heading", { name: "Onde a conversa começa." })).toBeVisible();
    expect(await db.store.findUniqueOrThrow({ where: { id: storeId } })).toMatchObject({
      segment: "crafts",
      city: "Campinas",
      state: "SP",
      postalCode: "13015000",
      directoryOptIn: true,
    });
  } finally {
    await db.store.deleteMany({ where: { id: storeId } });
    await db.$disconnect();
  }
});
