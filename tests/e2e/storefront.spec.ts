import { expect, test } from "@playwright/test";
import { fixtures, testDatabase } from "../setup/e2e-fixtures";

test.describe("vitrine pública", () => {
  test("seleciona variante e preserva o carrinho ao recarregar", async ({ page }) => {
    await page.goto(`/${fixtures.firstSlug}`);

    await expect(
      page.getByRole("heading", { name: "Encontre seu próximo favorito." })
    ).toBeVisible();
    await page.getByRole("button", { name: "Ver Cookie com chocolate" }).click();
    await expect(page.getByRole("heading", { name: /Cookie com chocolate/ })).toBeVisible();
    await expect(page.getByRole("dialog")).toBeFocused();
    await expect(page.getByLabel("Quantidade")).not.toBeFocused();

    await page.getByRole("combobox", { name: "Escolha uma opção" }).click();
    await page.getByRole("option", { name: /Dupla/ }).click();
    await page.getByRole("button", { name: "Adicionar ao carrinho" }).click();

    const cart = page.getByRole("button", { name: /Abrir carrinho, 1 itens/ });

    await expect(cart).toBeVisible();
    await page.reload();
    await expect(cart).toBeVisible();

    await cart.click();
    await expect(page.getByRole("heading", { name: "Seu carrinho" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Cookie com chocolate · Dupla" })).toBeVisible();
  });

  test("produto tem link compartilhável com metadados próprios", async ({ page }) => {
    await page.goto(`/${fixtures.firstSlug}`);

    await expect(page).toHaveTitle(/.+/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`/${fixtures.firstSlug}$`)
    );

    const productLink = page.getByRole("link", { name: "Cookie com chocolate", exact: true });

    await expect(productLink).toHaveAttribute("href", /\?produto=[0-9a-f-]{36}$/);
    await productLink.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page).toHaveURL(/\?produto=[0-9a-f-]{36}$/);

    const sharedUrl = page.url();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).not.toHaveURL(/produto=/);

    await page.goto(sharedUrl);
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page).toHaveTitle(/^Cookie com chocolate \| /);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      /^Cookie com chocolate \| /
    );

    await page.goto(`/${fixtures.firstSlug}?produto=00000000-0000-4000-8000-000000000000`);
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("vitrine Free identifica a loja e leva à tua vitrine", async ({ page }) => {
    await page.goto(`/${fixtures.secondSlug}`);

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Ateliê de teste");

    const badge = page.getByRole("link", { name: /Criado com tua vitrine/ });

    await expect(badge).toHaveAttribute("href", /^\/\?utm_source=vitrine/);
    await expect(badge).toHaveAttribute("target", "_blank");

    const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
    const response = await page.request.get(new URL(ogImage ?? "").pathname);

    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toMatch(/^image\//);
  });

  test("se mantém utilizável no celular", async ({ page }) => {
    await page.goto(`/${fixtures.firstSlug}`);

    await expect(page.getByRole("button", { name: /Abrir carrinho/ })).toBeVisible();
    await page.getByRole("button", { name: "Ver Cookie com chocolate" }).click();
    await expect(page.getByRole("button", { name: "Adicionar ao carrinho" })).toBeVisible();
  });

  test("adiciona produto simples ao carrinho direto pela listagem", async ({ page }) => {
    await page.goto(`/${fixtures.secondSlug}`);

    await page
      .getByRole("button", { name: "Adicionar Caneca artesanal ao carrinho", exact: true })
      .click();
    await expect(page.getByRole("button", { name: /Abrir carrinho, 1 itens/ })).toBeVisible();
  });

  test("destaca a campanha e oferece uma saída clara para o catálogo", async ({ page }) => {
    const db = testDatabase();
    const store = await db.store.findUniqueOrThrow({
      where: { id: fixtures.firstStore },
      select: { trialStartedAt: true },
    });

    try {
      await db.store.update({
        where: { id: fixtures.firstStore },
        data: { trialStartedAt: new Date() },
      });
      await db.promotionCampaign.create({
        data: {
          storeId: fixtures.firstStore,
          title: "Semana do café",
          description: "Uma seleção especial.",
          ctaLabel: "Ver campanha",
          active: true,
          products: {
            create: {
              productId: fixtures.product,
            },
          },
        },
      });

      await page.goto(`/${fixtures.firstSlug}?campaign=1`);

      await expect(
        page.getByRole("heading", { name: "Semana do café", exact: true })
      ).toBeVisible();
      // A lista da página da campanha leva o nome da campanha, não "Todos os produtos".
      await expect(page.getByRole("heading", { name: /^Semana do café \d+$/ })).toBeVisible();
      await expect(page.getByRole("heading", { name: /^Todos os produtos/ })).toHaveCount(0);
      await expect(
        page.getByRole("heading", { name: "Encontre seu próximo favorito." })
      ).toHaveCount(0);
      await expect(page.getByText("Campanha ativa")).toHaveCount(0);
      await expect(
        page.getByRole("link", { name: "Voltar para todos os produtos", exact: true })
      ).toHaveAttribute("href", `/${fixtures.firstSlug}`);
    } finally {
      await db.promotionCampaign.deleteMany({ where: { storeId: fixtures.firstStore } });
      await db.store.update({
        where: { id: fixtures.firstStore },
        data: { trialStartedAt: store.trialStartedAt },
      });
      await db.$disconnect();
    }
  });

  test("lista e placeholder do carrinho cabem no celular", async ({ page }) => {
    const db = testDatabase();
    const store = await db.store.findUniqueOrThrow({
      where: { id: fixtures.firstStore },
      select: { template: true, trialStartedAt: true },
    });

    try {
      await db.store.update({
        where: { id: fixtures.firstStore },
        data: { template: "list", trialStartedAt: new Date() },
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/${fixtures.firstSlug}`);

      const productButton = page.getByRole("button", {
        name: "Ver Cookie com chocolate",
        exact: true,
      });
      const card = page.getByRole("article").filter({ has: productButton });

      await expect(card).toBeVisible();
      expect(await card.evaluate((element) => getComputedStyle(element).flexDirection)).toBe("row");
      const cardBox = await card.boundingBox();

      expect(cardBox).not.toBeNull();
      expect(cardBox?.x).toBeGreaterThanOrEqual(0);
      expect((cardBox?.x ?? 0) + (cardBox?.width ?? 0)).toBeLessThanOrEqual(390);
      expect(await card.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(
        await card.evaluate((element) => element.clientWidth)
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        390
      );

      const detailsBox = await card.getByRole("button", { name: "Ver detalhes" }).boundingBox();

      expect(detailsBox).not.toBeNull();
      expect(detailsBox?.x).toBeGreaterThanOrEqual(cardBox?.x ?? 0);
      expect((detailsBox?.x ?? 0) + (detailsBox?.width ?? 0)).toBeLessThanOrEqual(
        (cardBox?.x ?? 0) + (cardBox?.width ?? 0)
      );

      await productButton.click();
      await page.getByRole("combobox", { name: "Escolha uma opção" }).click();
      await page.getByRole("option", { name: /Dupla/ }).click();
      await page.getByRole("button", { name: "Adicionar ao carrinho" }).click();
      await page.getByRole("button", { name: /Abrir carrinho, 1 itens/ }).click();

      const cart = page.getByRole("dialog", { name: "Seu carrinho" });

      await expect(cart).toBeVisible();
      // O carrinho entra deslizando; mede só depois que a animação termina.
      await cart.evaluate((element) =>
        Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished))
      );

      const thumbnail = cart.getByTestId("product-image");
      const placeholderIcon = cart.getByTestId("product-image-placeholder-icon");
      const [thumbnailBox, placeholderIconBox] = await Promise.all([
        thumbnail.boundingBox(),
        placeholderIcon.boundingBox(),
      ]);

      expect(thumbnailBox).not.toBeNull();
      expect(placeholderIconBox).not.toBeNull();
      expect(placeholderIconBox?.x).toBeGreaterThanOrEqual(thumbnailBox?.x ?? 0);
      expect(placeholderIconBox?.y).toBeGreaterThanOrEqual(thumbnailBox?.y ?? 0);
      expect((placeholderIconBox?.x ?? 0) + (placeholderIconBox?.width ?? 0)).toBeLessThanOrEqual(
        (thumbnailBox?.x ?? 0) + (thumbnailBox?.width ?? 0)
      );
      expect((placeholderIconBox?.y ?? 0) + (placeholderIconBox?.height ?? 0)).toBeLessThanOrEqual(
        (thumbnailBox?.y ?? 0) + (thumbnailBox?.height ?? 0)
      );
    } finally {
      await db.store.update({
        where: { id: fixtures.firstStore },
        data: { template: store.template, trialStartedAt: store.trialStartedAt },
      });
      await db.$disconnect();
    }
  });

  test("favoritos persistem e escolhas não vazam entre lojas", async ({ page }) => {
    test.slow();
    await page.goto(`/${fixtures.firstSlug}`);
    await page.getByRole("button", { name: "Curtir Cookie com chocolate", exact: true }).click();
    await page.getByRole("button", { name: "Ver Cookie com chocolate", exact: true }).click();
    await page.getByRole("combobox", { name: "Escolha uma opção" }).click();
    await page.getByRole("option", { name: /Dupla/ }).click();
    await page.getByRole("button", { name: "Adicionar ao carrinho" }).click();
    await expect(page.getByRole("button", { name: /Abrir carrinho, 1 itens/ })).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Descurtir Cookie com chocolate", exact: true })
    ).toHaveAttribute("aria-pressed", "true");
    await page.goto(`/${fixtures.secondSlug}`);
    await expect(page.getByRole("button", { name: /Abrir carrinho, 0 itens/ })).toBeVisible();
    await page.getByRole("button", { name: "Ver favoritos" }).click();
    await expect(page.getByRole("heading", { name: "Seus favoritos aparecem aqui" })).toBeVisible();
    await page.goto(`/${fixtures.firstSlug}`);
    await expect(page.getByRole("button", { name: /Abrir carrinho, 1 itens/ })).toBeVisible();
    await page.getByRole("button", { name: "Descurtir Cookie com chocolate", exact: true }).click();
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Curtir Cookie com chocolate", exact: true })
    ).toHaveAttribute("aria-pressed", "false");
  });

  test("variante indisponível impede envio do carrinho", async ({ page }) => {
    const db = testDatabase();

    try {
      await page.goto(`/${fixtures.firstSlug}`);
      await page.getByRole("button", { name: "Ver Cookie com chocolate", exact: true }).click();
      await page.getByRole("combobox", { name: "Escolha uma opção" }).click();
      await page.getByRole("option", { name: /Dupla/ }).click();
      await page.getByRole("button", { name: "Adicionar ao carrinho" }).click();
      await db.productVariant.update({
        where: { id: fixtures.variant },
        data: { available: false },
      });
      await page.getByRole("button", { name: /Abrir carrinho, 1 itens/ }).click();
      await expect(
        page.getByText("Indisponível. Remova este item ou escolha outra opção.")
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Enviar pedido pelo WhatsApp" })
      ).toBeDisabled();
      await page.reload();
      await page.getByRole("button", { name: /Abrir carrinho, 1 itens/ }).click();
      await expect(
        page.getByRole("button", { name: "Enviar pedido pelo WhatsApp" })
      ).toBeDisabled();
    } finally {
      await db.productVariant.update({
        where: { id: fixtures.variant },
        data: { available: true },
      });
      await db.$disconnect();
    }
  });

  test("preview não registra visitas nem curtidas", async ({ page, context }) => {
    const db = testDatabase();
    const analyticsRequests: string[] = [];

    try {
      await context.addCookies([
        {
          name: "tv-local-store",
          value: fixtures.firstStore,
          url: "http://localhost:3100",
          httpOnly: true,
          sameSite: "Strict",
        },
      ]);
      const before = await Promise.all([
        db.metricEvent.count({ where: { storeId: fixtures.firstStore } }),
        db.productLike.count({ where: { storeId: fixtures.firstStore } }),
      ]);

      page.on("request", (request) => {
        if (/\/events$|\/like$|\/orders$/.test(request.url()))
          analyticsRequests.push(request.url());
      });
      await page.goto("/admin/preview");
      await page.getByRole("button", { name: "Curtir Cookie com chocolate", exact: true }).click();
      await page.getByRole("button", { name: "Ver Cookie com chocolate", exact: true }).click();
      await expect(page.getByRole("button", { name: "Adicionar ao carrinho" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toBeHidden();
      await page.reload();
      await expect(
        page.getByRole("button", { name: "Descurtir Cookie com chocolate", exact: true })
      ).toBeVisible();
      const after = await Promise.all([
        db.metricEvent.count({ where: { storeId: fixtures.firstStore } }),
        db.productLike.count({ where: { storeId: fixtures.firstStore } }),
      ]);

      expect(analyticsRequests).toEqual([]);
      expect(after).toEqual(before);
    } finally {
      await db.$disconnect();
    }
  });

  test("envia uma avaliação da vitrine sem dados pessoais", async ({ page }, testInfo) => {
    const db = testDatabase();
    const message = `Feedback da vitrine ${testInfo.project.name}`;

    try {
      await page.goto(`/${fixtures.firstSlug}`);
      await page.getByRole("button", { name: "Avaliar experiência" }).click();
      await page.getByRole("radio", { name: "Encontrei o que procurava", exact: true }).click();
      await page.getByRole("radio", { name: "5 estrelas" }).click();
      await page.getByLabel("Comentário opcional").fill(message);
      await page.getByRole("button", { name: "Enviar opinião" }).click();

      await expect(page.getByText("Obrigado! Sua opinião foi enviada para a loja.")).toBeVisible();
      await expect.poll(() => db.feedback.count({ where: { message } })).toBe(1);
    } finally {
      await db.feedback.deleteMany({ where: { message } });
      await db.$disconnect();
    }
  });
});
