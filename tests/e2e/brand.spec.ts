import { expect, test } from "@playwright/test";

test("mantém a marca acessível no cabeçalho e na autenticação, inclusive no celular", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  const brand = page.locator("header").getByRole("link", { name: "tua vitrine" });

  await expect(brand).toBeVisible();
  await expect(brand.getByRole("img", { name: "tua vitrine" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(brand).toBeFocused();
  await expect(page).toHaveTitle("tua vitrine | Catálogo online com pedidos pelo WhatsApp");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /^https?:\/\/[^/]+\/?$/
  );

  const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
  const ogResponse = await page.request.get(new URL(ogImage ?? "/og").pathname);

  expect(ogResponse.ok()).toBe(true);
  expect(ogResponse.headers()["content-type"]).toContain("image/png");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth)
  );

  const instagram = page.locator("footer").getByRole("link", { name: /Instagram: tua\.vitrine/ });

  await expect(instagram).toHaveAttribute("href", "https://www.instagram.com/tua.vitrine/");
  await expect(instagram).toHaveAttribute("target", "_blank");
  await expect(instagram).toHaveAttribute("rel", "noopener noreferrer");

  const jsonLd = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent()) ?? "{}"
  );

  expect(jsonLd["@type"]).toBe("Organization");
  expect(jsonLd.sameAs).toContain("https://www.instagram.com/tua.vitrine/");

  await page.screenshot({ path: testInfo.outputPath("home.png"), fullPage: true });

  const icon = page.locator('link[rel="icon"][type="image/svg+xml"]');
  const iconUrl = await icon.getAttribute("href");

  expect(iconUrl).toBeTruthy();
  const response = await page.request.get(iconUrl ?? "/icon.svg");

  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("image/svg+xml");

  await page.goto("/recuperar-senha");
  await expect(page.getByRole("link", { name: "tua vitrine" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("auth.png"), fullPage: true });
  await expect(page.getByText("Seu negócio mais perto", { exact: false })).toHaveCount(0);
});
