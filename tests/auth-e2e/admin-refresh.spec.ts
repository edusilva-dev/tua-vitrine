import { randomUUID } from "node:crypto";
import { readdir, readFile, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";
import { storeIdentity } from "../helpers/store-profile";

// Roda sobre o build de produção: o painel precisa mostrar o que acabou de ser salvo sem recarregar.
const origin = "http://localhost:3200";
const runId = randomUUID().slice(0, 8);
const email = `refresh-e2e-${runId}@example.test`;
const slug = `refresh-e2e-${runId}`;
const password = "Refresh-auth-password-2026!";
const outbox = resolve("work/auth-test-outbox");

function database() {
  const url = process.env.E2E_DATABASE_URL;

  if (!url || new URL(url).pathname !== "/tuavitrine_test") throw new Error("Banco inválido.");

  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

async function mailLink(to: string, subject: string) {
  let link = "";

  await expect
    .poll(async () => {
      for (const file of await readdir(outbox).catch(() => [] as string[])) {
        const message = JSON.parse(await readFile(resolve(outbox, file), "utf8")) as {
          to: string;
          subject: string;
          text: string;
        };

        if (message.to === to && message.subject === subject) {
          link = message.text.match(/https?:\/\/\S+/)?.[0] ?? "";

          return Boolean(link);
        }
      }

      return false;
    })
    .toBe(true);

  return link;
}

async function put(page: Page, pathname: string, data: unknown) {
  const status = await page.evaluate(
    async ({ url, body }) =>
      (
        await fetch(url, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        })
      ).status,
    { url: new URL(pathname, `${origin}/`).toString(), body: data }
  );

  expect(status).toBe(200);
}

test.afterAll(async () => {
  const db = database();

  try {
    await db.store.deleteMany({ where: { slug } });
    await db.user.deleteMany({ where: { email } });
  } finally {
    await db.$disconnect();
  }

  for (const file of await readdir(outbox).catch(() => [] as string[])) {
    const path = resolve(outbox, file);
    const message = JSON.parse(await readFile(path, "utf8").catch(() => "{}")) as { to?: unknown };

    if (message.to === email) await unlink(path);
  }
});

test("o painel mostra trial, produto e pedido salvos sem recarregar", async ({ page }) => {
  const signup = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin },
    data: { name: "Lojista do painel", email, password, callbackURL: "/admin" },
  });

  expect(signup.ok()).toBe(true);
  await page.goto(await mailLink(email, "Confirme seu e-mail"));
  await expect(page).toHaveURL(/\/admin\/onboarding$/);
  await put(page, "/api/admin/onboarding/store", {
    ...storeIdentity,
    name: "Loja do painel",
    slug,
  });
  await put(page, "/api/admin/onboarding/whatsapp", { whatsapp: "+5511999999999" });

  await page.goto("/admin/products");
  // O aviso de métricas fica fixo no rodapé e cobre os cliques do teste.
  await page
    .getByRole("region", { name: "Você escolhe sobre as métricas" })
    .getByRole("button", { name: "Recusar métricas" })
    .click();
  const heading = page.getByRole("heading", { name: /Meus produtos/ });

  await expect(heading).toContainText("0");
  await page.getByRole("button", { name: "Adicionar produto", exact: true }).first().click();
  const productDialog = page.getByRole("dialog", { name: "Um novo produto na vitrine" });

  await productDialog.getByLabel("Nome do produto").fill("Camiseta do painel");
  await productDialog.getByLabel("Preço normal (R$)", { exact: true }).fill("5990");
  await productDialog.getByRole("button", { name: "Adicionar produto", exact: true }).click();
  await expect(productDialog).toBeHidden();
  await expect(heading).toContainText("1");
  await expect(page.getByText("Camiseta do painel")).toBeVisible();

  // O primeiro produto conclui o cadastro da loja, e só então o trial fica disponível.
  await page.goto("/admin");
  await page.getByRole("button", { name: "Ativar trial de 14 dias" }).click();
  await expect(page.getByText("Seu trial Profissional está ativo")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ativar trial de 14 dias" })).toHaveCount(0);

  const db = database();

  try {
    const store = await db.store.findUniqueOrThrow({ where: { slug } });
    const product = await db.product.findFirstOrThrow({ where: { storeId: store.id } });

    const order = await db.order.create({
      data: {
        storeId: store.id,
        number: 1001,
        contentHash: randomUUID(),
        subtotalCents: 5990,
      },
    });

    await db.orderItem.create({
      data: {
        storeId: store.id,
        orderId: order.id,
        productId: product.id,
        label: "Camiseta do painel",
        unitPriceCents: 5990,
        quantity: 1,
        position: 0,
      },
    });
  } finally {
    await db.$disconnect();
  }

  await page.goto("/admin/orders");
  const summary = page.getByRole("region", { name: "Resumo do mês" });

  await expect(page.getByRole("button", { name: /#1001.*Novo/ })).toBeVisible();
  await page.getByRole("button", { name: /#1001/ }).click();
  const orderDialog = page.getByRole("dialog", { name: "Pedido #1001" });

  await orderDialog.getByRole("button", { name: "Confirmar venda" }).click();
  await expect(orderDialog).toBeHidden();
  await expect(page.getByRole("button", { name: /#1001.*Confirmado/ })).toBeVisible();
  await expect(summary).toContainText("59,90");
});
