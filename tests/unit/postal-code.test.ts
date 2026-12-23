import { describe, expect, test } from "bun:test";
import type { PostalAddressDTO } from "../../modules/stores/contracts";
import { lookupPostalCode } from "../../modules/stores/server/postal-code";

type Reply = () => Promise<Response>;

const json =
  (body: unknown, status = 200): Reply =>
  async () =>
    Response.json(body, { status });
const down: Reply = async () => {
  throw new Error("rede");
};
const viaCepAddress = {
  logradouro: "Avenida Paulista",
  bairro: "Bela Vista",
  localidade: "São Paulo",
  uf: "SP",
  complemento: "de 1512 a 2132 - lado par",
};
const brasilApiAddress = {
  cep: "01310200",
  state: "SP",
  city: "São Paulo",
  neighborhood: "Bela Vista",
  street: "Avenida Paulista",
  service: "correios",
};
const paulista: PostalAddressDTO = {
  addressLine: "Avenida Paulista",
  neighborhood: "Bela Vista",
  city: "São Paulo",
  state: "SP",
};

function services(viaCep: Reply, brasilApi: Reply, requested: string[] = []) {
  return async (url: string) => {
    requested.push(url);

    if (url.startsWith("https://viacep.com.br/")) return viaCep();

    if (url.startsWith("https://brasilapi.com.br/")) return brasilApi();

    throw new Error(`URL inesperada: ${url}`);
  };
}

describe("busca de CEP", () => {
  test("consulta os dois serviços enviando somente o CEP", async () => {
    const requested: string[] = [];
    const address = await lookupPostalCode(
      "01310200",
      services(json(viaCepAddress), json(brasilApiAddress), requested)
    );

    expect(requested.sort()).toEqual([
      "https://brasilapi.com.br/api/cep/v1/01310200",
      "https://viacep.com.br/ws/01310200/json/",
    ]);
    expect(address).toEqual(paulista);
  });

  test("usa a BrasilAPI quando a ViaCEP não responde", async () => {
    expect(await lookupPostalCode("01310200", services(down, json(brasilApiAddress)))).toEqual(
      paulista
    );
    expect(
      await lookupPostalCode("01310200", services(json({}, 503), json(brasilApiAddress)))
    ).toEqual(paulista);
  });

  test("usa a ViaCEP quando a BrasilAPI não responde", async () => {
    expect(await lookupPostalCode("01310200", services(json(viaCepAddress), down))).toEqual(
      paulista
    );
  });

  test("não espera o serviço lento quando o outro já respondeu", async () => {
    const slow: Reply = () => new Promise(() => undefined);
    const started = Date.now();

    expect(await lookupPostalCode("01310200", services(slow, json(brasilApiAddress)))).toEqual(
      paulista
    );
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("aceita CEP geral sem rua nem bairro", async () => {
    const general = { cep: "88000000", state: "SC", city: "Florianópolis", service: "correios" };

    const expected: PostalAddressDTO = {
      addressLine: "",
      neighborhood: "",
      city: "Florianópolis",
      state: "SC",
    };

    expect(await lookupPostalCode("88000000", services(down, json(general)))).toEqual(expected);
  });

  test("diferencia CEP inexistente de serviço indisponível", async () => {
    const notFound = json({ name: "CepPromiseError", type: "service_error" }, 404);

    await expect(
      lookupPostalCode("99999999", services(json({ erro: "true" }), notFound))
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      lookupPostalCode("99999999", services(json({ erro: true }), down))
    ).rejects.toMatchObject({ status: 404 });
    await expect(lookupPostalCode("99999999", services(down, notFound))).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      lookupPostalCode("01310200", services(json({}, 503), json({}, 500)))
    ).rejects.toMatchObject({ status: 502 });
    await expect(
      lookupPostalCode("01310200", services(json({ uf: "XX" }), json({ state: "XX" })))
    ).rejects.toMatchObject({ status: 502 });
    await expect(lookupPostalCode("01310200", services(down, down))).rejects.toMatchObject({
      status: 502,
    });
  });

  test("não consulta os serviços com CEP inválido", async () => {
    let called = false;

    await expect(
      lookupPostalCode("../x", async () => {
        called = true;

        return Response.json({});
      })
    ).rejects.toThrow();
    expect(called).toBe(false);
  });
});
