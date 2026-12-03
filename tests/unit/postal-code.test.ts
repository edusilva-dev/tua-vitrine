import { describe, expect, test } from "bun:test";
import { lookupPostalCode } from "../../modules/stores/server/postal-code";

const reply =
  (body: unknown, status = 200) =>
  async () =>
    Response.json(body, { status });

describe("busca de CEP", () => {
  test("converte a resposta do ViaCEP e envia somente o CEP", async () => {
    let requested = "";
    const address = await lookupPostalCode("01310200", async (url) => {
      requested = url;

      return Response.json({
        logradouro: "Avenida Paulista",
        bairro: "Bela Vista",
        localidade: "São Paulo",
        uf: "SP",
        complemento: "de 1512 a 2132 - lado par",
      });
    });

    expect(requested).toBe("https://viacep.com.br/ws/01310200/json/");
    expect(address).toEqual({
      addressLine: "Avenida Paulista",
      neighborhood: "Bela Vista",
      city: "São Paulo",
      state: "SP",
    });
  });

  test("diferencia CEP inexistente de serviço indisponível", async () => {
    await expect(lookupPostalCode("99999999", reply({ erro: "true" }))).rejects.toMatchObject({
      status: 404,
    });
    await expect(lookupPostalCode("01310200", reply({}, 503))).rejects.toMatchObject({
      status: 502,
    });
    await expect(lookupPostalCode("01310200", reply({ uf: "XX" }))).rejects.toMatchObject({
      status: 502,
    });
    await expect(
      lookupPostalCode("01310200", async () => {
        throw new Error("rede");
      })
    ).rejects.toMatchObject({ status: 502 });
  });

  test("não consulta o serviço com CEP inválido", async () => {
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
