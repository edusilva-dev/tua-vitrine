import { afterAll, beforeAll, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { db } from "../../lib/server/db";
import { createStore, getStoreBySlug, saveSettings } from "../../modules/stores/server/service";
import { emptyStoreProfile, storeIdentity } from "../helpers/store-profile";

const run = randomUUID().slice(0, 8);
const slug = `perfil-${run}`;
let storeId = "";
let otherStoreId = "";

const settings = {
  ...emptyStoreProfile,
  ...storeIdentity,
  name: "Loja com perfil",
  whatsapp: "+5511999999999",
  primaryColor: "#2563eb",
  template: "grid",
  catalogGrouping: "continuous",
  logoAssetId: null,
  customization: { version: 1, tagline: "" },
  neighborhood: "Centro",
  addressLine: "Rua das Flores, 120",
  businessHours: "Seg. a sex., das 9h às 18h",
  instagram: "@LojaComPerfil",
};

beforeAll(async () => {
  storeId = (await createStore({ ...storeIdentity, name: "Loja com perfil", slug })).id;
  otherStoreId = (await createStore({ ...storeIdentity, name: "Outra loja", slug: `outra-${run}` }))
    .id;
  await db.store.update({
    where: { id: storeId },
    data: { status: "ACTIVE", whatsapp: "+5511999999999", onboardingCompletedAt: new Date() },
  });
});

afterAll(async () => {
  await db.store.deleteMany({ where: { id: { in: [storeId, otherStoreId].filter(Boolean) } } });
});

test("salva o perfil no Free sem alterar outra loja", async () => {
  const saved = await saveSettings({ storeId }, settings);

  expect(saved).toMatchObject({
    segment: "gifts",
    city: "Campinas",
    state: "SP",
    addressLine: "Rua das Flores, 120",
    instagram: "lojacomperfil",
    directoryOptIn: false,
  });
  expect(await db.store.findUniqueOrThrow({ where: { id: otherStoreId } })).toMatchObject({
    neighborhood: "",
    addressLine: "",
    instagram: "",
  });
});

test("a vitrine pública só recebe rua e número com autorização", async () => {
  await saveSettings({ storeId }, settings);
  expect(await getStoreBySlug(slug)).toMatchObject({ addressLine: "", neighborhood: "Centro" });

  await saveSettings({ storeId }, { ...settings, showFullAddress: true });
  expect(await getStoreBySlug(slug)).toMatchObject({ addressLine: "Rua das Flores, 120" });
});
