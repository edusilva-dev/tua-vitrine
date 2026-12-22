import { expect, test } from "@playwright/test";
import { guides } from "../../modules/landing/guides";

test("a página inicial leva aos guias e o sitemap lista todos", async ({ page }) => {
  await page.goto("/");

  for (const guide of guides)
    await expect(page.locator(`main a[href="${guide.path}"]`)).toBeVisible();

  const sitemap = await (await page.request.get("/sitemap.xml")).text();

  for (const guide of guides) expect(sitemap).toContain(`${guide.path}</loc>`);

  await page.getByRole("link", { name: /Catálogo de semijoias/ }).click();
  await expect(page).toHaveURL(/\/catalogo-digital\/semijoias$/);
  await page.getByRole("link", { name: "Comparar todos os recursos" }).click();
  await expect(page).toHaveURL(/\/#planos$/);
});

test("cada guia tem metadados próprios, chamada para cadastro e cabe na tela", async ({
  page,
}, testInfo) => {
  for (const guide of guides) {
    await page.goto(guide.path);
    await expect(page).toHaveTitle(`${guide.title} | tua vitrine`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(guide.heading);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`${guide.path}$`)
    );
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    await expect(page.locator('[data-analytics-location="hero"]')).toHaveAttribute(
      "href",
      "/cadastro"
    );
    await expect(page.getByText("Pedido #1042")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => window.innerWidth)
    );
    await page.screenshot({ path: testInfo.outputPath(`${guide.page}.png`), fullPage: true });
  }
});

test("guia inexistente responde 404", async ({ page }) => {
  expect((await page.goto("/catalogo-digital/nao-existe"))?.status()).toBe(404);
});
