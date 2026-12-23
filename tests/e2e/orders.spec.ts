import { expect, type Page, test } from "@playwright/test";
import { fixtures, testDatabase } from "../setup/e2e-fixtures";

const origin = "http://localhost:3100";

async function addCookieToCart(page: Page, path = `/${fixtures.firstSlug}`) {
  await page.goto(path);
  await page.getByRole("button", { name: "Ver Cookie com chocolate", exact: true }).click();
  await page.getByRole("combobox", { name: "Escolha uma opção" }).click();
  await page.getByRole("option", { name: /Dupla/ }).click();
  await page.getByRole("button", { name: "Adicionar ao carrinho" }).click();
  await page.getByRole("button", { name: /Abrir carrinho, 1 itens/ }).click();
}

async function sendCart(page: Page) {
  const whatsapp = page.waitForRequest(/^https:\/\/wa\.me\//);

  await page.getByRole("button", { name: "Enviar pedido pelo WhatsApp" }).click();

  const { searchParams } = new URL((await whatsapp).url());

  await page.waitForURL(/^https:\/\/wa\.me\//);

  return searchParams.get("text") ?? "";
}

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth)
  );
}

test.describe("pedidos", () => {
  const db = testDatabase();
  const where = { storeId: fixtures.firstStore };

  // A primeira compilação em desenvolvimento pode passar do limite de 4 s do carrinho.
  test.beforeAll(async ({ request }) => {
    const response = await request.post(`${origin}/api/stores/${fixtures.firstSlug}/orders`);

    expect(response.status()).toBe(403);
  });

  test.beforeEach(async ({ context }) => {
    await context.addCookies([
      {
        name: "tv-local-store",
        value: fixtures.firstStore,
        url: origin,
        httpOnly: true,
        sameSite: "Strict",
      },
    ]);
    await context.route("https://wa.me/**", (route) =>
      route.fulfill({ contentType: "text/html", body: "<p>WhatsApp</p>" })
    );
  });

  test.afterEach(async () => {
    await db.order.deleteMany({ where });
    await db.storeSubscription.deleteMany({ where });
    await db.store.update({ where: { id: fixtures.firstStore }, data: { lastOrderNumber: 1000 } });
  });

  test.afterAll(() => db.$disconnect());

  test("carrinho vira pedido e o lojista acompanha a venda no Profissional", async ({
    page,
  }, testInfo) => {
    const clicks = await db.metricEvent.count({ where: { ...where, type: "WHATSAPP_CLICK" } });

    await addCookieToCart(page);
    await expect(page.getByRole("button", { name: "Enviar pedido pelo WhatsApp" })).toBeEnabled();
    await page.screenshot({ path: testInfo.outputPath("carrinho.png") });

    expect(await sendCart(page)).toContain("Pedido #1001\n\nOlá, Café de teste!");
    await expect
      .poll(() => db.metricEvent.count({ where: { ...where, type: "WHATSAPP_CLICK" } }))
      .toBe(clicks + 1);

    // O pedido registrado esvazia o carrinho, para o cliente não mandar o mesmo pedido duas vezes.
    await page.goto(`/${fixtures.firstSlug}`);
    await expect(page.getByRole("button", { name: "Abrir carrinho, 0 itens" })).toBeVisible();

    await page.goto("/admin/orders");
    await expect(
      page.getByRole("heading", { name: "Sua vitrine recebeu 1 pedido este mês." })
    ).toBeVisible();
    await expect(page.getByText("#1001")).toHaveCount(0);
    await expectNoOverflow(page);
    await page.screenshot({ path: testInfo.outputPath("bloqueado.png"), fullPage: true });

    await db.storeSubscription.create({
      data: {
        ...where,
        stripeCustomerId: "cus_e2e_orders",
        plan: "PROFESSIONAL",
        status: "ACTIVE",
      },
    });
    await page.reload();
    await expectNoOverflow(page);
    await page.screenshot({ path: testInfo.outputPath("lista.png"), fullPage: true });

    await page.getByRole("button", { name: /#1001/ }).click();

    const dialog = page.getByRole("dialog", { name: "Pedido #1001" });

    await expect(dialog.getByText("1x Cookie com chocolate · Dupla")).toBeVisible();
    await dialog.getByLabel("Valor final").fill("2050");
    await dialog.getByLabel("Anotação (opcional)").fill("Entrega na sexta");
    await page.screenshot({ path: testInfo.outputPath("detalhe.png") });
    await dialog.getByRole("button", { name: "Confirmar venda" }).click();
    await expect(dialog).toBeHidden();

    const summary = page.getByRole("region", { name: "Resumo do mês" });

    await expect(summary).toContainText("20,50");
    await expect(page.getByRole("button", { name: /#1001.*Confirmado/ })).toBeVisible();
    await page.getByRole("link", { name: "Novos", exact: true }).click();
    await expect(page.getByText("Nenhum pedido encontrado")).toBeVisible();
    await page.getByLabel("Número do pedido").fill("#1001");
    await page.getByRole("button", { name: "Buscar pedido" }).click();
    await page.getByRole("button", { name: /#1001/ }).press("Enter");
    await expect(dialog.getByLabel("Anotação (opcional)")).toHaveValue("Entrega na sexta");
    await dialog.getByRole("button", { name: "Marcar como concluído" }).click();
    await expect(page.getByRole("button", { name: /#1001.*Concluído/ })).toBeVisible();
  });

  test("falha no registro não impede a conversa", async ({ page }) => {
    await page.route("**/api/stores/*/orders", (route) =>
      route.fulfill({ status: 500, json: { error: { code: "INTERNAL", message: "Erro" } } })
    );
    await addCookieToCart(page);

    const message = await sendCart(page);

    expect(message.startsWith("Olá, Café de teste!")).toBe(true);
    expect(message).not.toContain("Pedido #");
    expect(await db.order.count({ where })).toBe(0);
  });

  test("preview abre o WhatsApp sem criar pedido", async ({ page }) => {
    const before = await db.metricEvent.count({ where });

    await addCookieToCart(page, "/admin/preview");

    expect(await sendCart(page)).not.toContain("Pedido #");
    expect(await db.order.count({ where })).toBe(0);
    expect(await db.metricEvent.count({ where })).toBe(before);
  });

  test("campanha conta o banner, o link copiado e as vendas de quem abriu", async ({
    context,
    page,
  }, testInfo) => {
    await db.storeSubscription.create({
      data: {
        ...where,
        stripeCustomerId: "cus_e2e_orders",
        plan: "PROFESSIONAL",
        status: "ACTIVE",
      },
    });

    try {
      await page.goto("/admin/promotions");
      await expect(page.getByRole("region", { name: /^Desde/ })).toHaveCount(0);
      await page.getByLabel("Título").fill("Semana do café");
      await page.getByRole("checkbox", { name: "Cookie com chocolate" }).click();
      await page.getByRole("switch", { name: "Campanha ativa" }).click();
      await page.getByRole("button", { name: "Salvar campanha" }).click();

      const results = page.getByRole("region", { name: /^Desde/ });

      await expect(results).toContainText("Visitantes0");

      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.getByRole("button", { name: "Copiar link da campanha" }).click();
      await expect(page.getByText("Link da campanha copiado.")).toBeVisible();

      const link = new URL(await page.evaluate(() => navigator.clipboard.readText()));

      expect(`${link.pathname}${link.search}`).toBe(`/${fixtures.firstSlug}?campaign=1`);

      const opened = page.waitForResponse(
        (response) =>
          response.url().endsWith("/events") &&
          (response.request().postData()?.includes("CAMPAIGN_VIEW") ?? false)
      );

      await addCookieToCart(page, `${link.pathname}${link.search}`);
      expect((await opened).status()).toBe(204);
      // Na página da campanha, a lista leva o nome da campanha.
      await expect(
        page.getByRole("heading", { name: /^Semana do café \d+$/, includeHidden: true })
      ).toHaveCount(1);
      await sendCart(page);
      await expect.poll(() => db.order.count({ where })).toBe(1);
      await db.order.updateMany({ where, data: { status: "CONFIRMED", finalCents: 1800 } });

      // O mesmo produto pedido pela lista completa não entra nas vendas da campanha.
      await page.goto(`/${fixtures.firstSlug}`);
      await page.evaluate(() => localStorage.clear());
      await addCookieToCart(page);
      await page
        .getByRole("button", { name: "Aumentar quantidade de Cookie com chocolate" })
        .click();
      await sendCart(page);
      await expect.poll(() => db.order.count({ where })).toBe(2);
      await db.order.updateMany({
        where: { ...where, number: 1002 },
        data: { status: "COMPLETED", finalCents: 3600 },
      });
      await page.goto(`/${fixtures.firstSlug}`);
      await page.getByRole("link", { name: "Ver produtos" }).click();
      await expect(page).toHaveURL(/campaign=1/);
      await expect
        .poll(() => db.metricEvent.count({ where: { ...where, type: "BANNER_CLICK" } }))
        .toBe(1);
      await page.goto("/admin/promotions");
      await expect(results).toContainText("Cliques no banner1");
      await expect(results).toContainText("Visitantes1");
      await expect(results).toContainText("Cliques no WhatsApp2");
      await expect(results).toContainText("Pedidos11 confirmado");
      await expect(results).toContainText("18,00");
      await expectNoOverflow(page);
      await page.screenshot({ path: testInfo.outputPath("campanha.png") });
    } finally {
      await db.promotionCampaign.deleteMany({ where });
      await db.metricEvent.deleteMany({ where: { ...where, type: "BANNER_CLICK" } });
    }
  });

  test("cancela de uma vez os pedidos sem resposta", async ({ page }) => {
    await db.storeSubscription.create({
      data: {
        ...where,
        stripeCustomerId: "cus_e2e_orders",
        plan: "PROFESSIONAL",
        status: "ACTIVE",
      },
    });
    await db.order.create({
      data: {
        ...where,
        number: 1001,
        contentHash: "antigo",
        subtotalCents: 1800,
        createdAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
      },
    });
    await page.goto("/admin/orders");
    await expect(page.getByRole("button", { name: /#1001.*Sem resposta/ })).toBeVisible();
    await page.getByRole("button", { name: "Cancelar os sem resposta" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Cancelar pedidos", exact: true })
      .click();
    await expect(page.getByRole("button", { name: /#1001.*Cancelado/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancelar os sem resposta" })).toHaveCount(0);
  });
});
