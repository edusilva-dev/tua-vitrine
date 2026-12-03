import { describe, expect, test } from "bun:test";
import { Glob } from "bun";
import {
  reservedSlugs,
  storeIdentitySchema,
  storeSettingsSchema,
} from "../../modules/stores/contracts";
import { mapsLink, storeRegion, withPublicAddress } from "../../modules/stores/profile";
import { emptyStoreProfile, storeIdentity } from "../helpers/store-profile";

const settings = {
  ...emptyStoreProfile,
  name: "Ateliê Flor",
  whatsapp: "+5511999999999",
  primaryColor: "#245c60",
  template: "grid",
  catalogGrouping: "continuous",
  logoAssetId: null,
  customization: { version: 1, tagline: "" },
};

function invalidFields(input: object) {
  const result = storeSettingsSchema.safeParse({ ...settings, ...input });

  return result.success ? [] : result.error.issues.map((issue) => issue.path[0]);
}

describe("perfil da loja", () => {
  test("exige segmento, cidade e estado no cadastro", () => {
    const identity = { name: "Ateliê Flor", slug: "atelie-flor" };

    expect(storeIdentitySchema.safeParse(identity).success).toBe(false);
    expect(storeIdentitySchema.safeParse({ ...identity, ...storeIdentity }).success).toBe(true);
    expect(
      storeIdentitySchema.safeParse({ ...identity, ...storeIdentity, state: "XX" }).success
    ).toBe(false);
  });

  test("permite que lojas antigas salvem as configurações sem perfil", () => {
    expect(invalidFields({})).toEqual([]);
  });

  test("exige localização e segmento para entrar no catálogo de lojas", () => {
    expect(invalidFields({ directoryOptIn: true })).toEqual(["city", "state", "segment"]);
    expect(invalidFields({ ...storeIdentity, directoryOptIn: true })).toEqual([]);
  });

  test("não aceita endereço sem cidade nem exibição de endereço vazio", () => {
    expect(invalidFields({ addressLine: "Rua das Flores, 120" })).toEqual(["city", "state"]);
    expect(invalidFields({ ...storeIdentity, showFullAddress: true })).toEqual(["addressLine"]);
  });

  test("normaliza o Instagram e recusa outros endereços", () => {
    const parse = (instagram: string) =>
      storeSettingsSchema.parse({ ...settings, instagram }).instagram;

    expect(parse("@Atelie.Flor")).toBe("atelie.flor");
    expect(parse("https://www.instagram.com/atelie_flor/?hl=pt")).toBe("atelie_flor");
    expect(parse("")).toBe("");
    expect(invalidFields({ instagram: "https://exemplo.com/loja" })).toEqual(["instagram"]);
  });

  test("oculta rua e número quando o lojista não autoriza", () => {
    const profile = {
      ...emptyStoreProfile,
      ...storeIdentity,
      neighborhood: "Centro",
      addressLine: "Rua das Flores, 120",
    };

    expect(withPublicAddress(profile).addressLine).toBe("");
    expect(withPublicAddress({ ...profile, showFullAddress: true }).addressLine).toBe(
      "Rua das Flores, 120"
    );
    expect(storeRegion(profile)).toBe("Centro, Campinas - SP");
    expect(mapsLink(profile)).toContain(
      encodeURIComponent("Rua das Flores, 120, Centro, Campinas - SP")
    );
  });

  test("reserva todas as rotas de primeiro nível do app", async () => {
    const routes = new Set<string>(["lojas"]);

    for await (const path of new Glob("**/{page,route}.{ts,tsx}").scan({ cwd: "app" })) {
      const [first] = path.split("/").filter((part) => !part.startsWith("("));

      if (first && !first.startsWith("[") && !/^(page|route)\./.test(first)) routes.add(first);
    }

    expect([...routes].filter((route) => !reservedSlugs.includes(route))).toEqual([]);
  });
});
