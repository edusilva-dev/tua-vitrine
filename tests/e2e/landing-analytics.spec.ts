import { expect, test } from "@playwright/test";

test("mantém os cinco locais de conversão da landing com valores controlados", async ({ page }) => {
  await page.goto("/");

  const locations = ["header", "hero", "pricing", "final_cta", "footer"] as const;

  for (const location of locations) {
    await expect(page.locator(`[data-analytics-location="${location}"]`).first()).toHaveAttribute(
      "href",
      /\/cadastro/
    );
  }

  const pricing = page.locator('[data-analytics-location="pricing"]');

  await expect(pricing).toHaveCount(3);
  await expect(pricing.nth(0)).toHaveAttribute("data-analytics-plan", "FREE");
  await expect(pricing.nth(1)).toHaveAttribute("data-analytics-plan", "ESSENTIAL");
  await expect(pricing.nth(2)).toHaveAttribute("data-analytics-plan", "PROFESSIONAL");
  await expect(page.locator('[data-analytics-location="hero"]')).toHaveAttribute(
    "data-analytics-cta",
    "create_store"
  );
});
