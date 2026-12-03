import { describe, expect, test } from "bun:test";
import { Glob } from "bun";
import {
  reservedSlugs,
  storeIdentitySchema,
  storeSettingsSchema,
} from "../../modules/stores/contracts";
import {
  formatPostalCode,
  mapsLink,
  type StoreProfile,
  storeRegion,
  storeStreet,
  withPublicAddress,
} from "../../modules/stores/profile";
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

  test("aceita as opções ligadas por padrão mesmo sem perfil preenchido", () => {
    expect(invalidFields({ directoryOptIn: true, showFullAddress: true })).toEqual([]);
  });

  test("exige cidade, estado e número quando há rua", () => {
    expect(invalidFields({ addressLine: "Rua das Flores" })).toEqual([
      "city",
      "state",
      "addressNumber",
    ]);
    expect(invalidFields({ ...storeIdentity, addressNumber: "120" })).toEqual(["addressLine"]);
    expect(
      invalidFields({ ...storeIdentity, addressLine: "Rua das Flores", addressNumber: "s/n" })
    ).toEqual([]);
  });

  test("normaliza CEP e número", () => {
    const parsed = storeSettingsSchema.parse({
      ...settings,
      ...storeIdentity,
      postalCode: "13015-000",
      addressLine: "Rua das Flores",
      addressNumber: "nº 120",
    });

    expect(parsed).toMatchObject({ postalCode: "13015000", addressNumber: "120" });
    expect(invalidFields({ postalCode: "1301" })).toEqual(["postalCode"]);
    expect(formatPostalCode("13015000")).toBe("13015-000");
  });

  test("normaliza o Instagram e recusa outros endereços", () => {
    const parse = (instagram: string) =>
      storeSettingsSchema.parse({ ...settings, instagram }).instagram;

    expect(parse("@Atelie.Flor")).toBe("atelie.flor");
    expect(parse("https://www.instagram.com/atelie_flor/?hl=pt")).toBe("atelie_flor");
    expect(parse("")).toBe("");
    expect(invalidFields({ instagram: "https://exemplo.com/loja" })).toEqual(["instagram"]);
  });

  const address = {
    ...emptyStoreProfile,
    ...storeIdentity,
    neighborhood: "Centro",
    postalCode: "13015000",
    addressLine: "Rua das Flores",
    addressNumber: "120",
    addressComplement: "Loja 3",
  };

  test("oculta tudo que identifica a rua quando o lojista não autoriza", () => {
    expect(withPublicAddress(address)).toMatchObject({
      postalCode: "",
      addressLine: "",
      addressNumber: "",
      addressComplement: "",
      neighborhood: "Centro",
    });
    expect(withPublicAddress({ ...address, showFullAddress: true })).toMatchObject({
      addressLine: "Rua das Flores",
      addressNumber: "120",
    });
    expect(storeRegion(address)).toBe("Centro, Campinas - SP");
    expect(storeStreet(address)).toBe("Rua das Flores, 120, Loja 3");
  });

  test("busca no mapa por rua, número e CEP, sem complemento", () => {
    const query = (store: StoreProfile) => new URL(mapsLink(store)).searchParams.get("query");

    expect(query(address)).toBe("Rua das Flores, 120 - Centro, Campinas - SP, 13015-000, Brasil");
    expect(query({ ...address, addressNumber: "s/n" })).toBe(
      "Rua das Flores - Centro, Campinas - SP, 13015-000, Brasil"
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
