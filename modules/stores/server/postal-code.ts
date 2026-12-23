import "server-only";
import { z } from "zod";
import { AppError } from "@/lib/server/http";
import { logger } from "@/lib/server/logger";
import { brazilianStateSchema, type PostalAddressDTO } from "../contracts";

const LOOKUP_TIMEOUT_MS = 4000;

type Request = (url: string, init: RequestInit) => Promise<Response>;
type ProviderResult = PostalAddressDTO | "NOT_FOUND";
type Provider = {
  name: string;
  url: (postalCode: string) => string;
  parse: (response: Response) => Promise<ProviderResult>;
};

const viaCepSchema = z.union([
  z.object({ erro: z.union([z.literal("true"), z.literal(true)]) }),
  z.object({
    logradouro: z.string(),
    bairro: z.string(),
    localidade: z.string().min(1),
    uf: brazilianStateSchema,
  }),
]);

const brasilApiSchema = z.object({
  street: z.string().nullish(),
  neighborhood: z.string().nullish(),
  city: z.string().min(1),
  state: brazilianStateSchema,
});

/**
 * A ViaCEP às vezes não responde a chamadas feitas pelas funções da Vercel, fora do Brasil.
 * Por isso a busca consulta também a BrasilAPI, ao mesmo tempo, e usa a primeira resposta válida.
 */
const providers: Provider[] = [
  {
    name: "ViaCEP",
    url: (postalCode) => `https://viacep.com.br/ws/${postalCode}/json/`,
    async parse(response) {
      if (!response.ok) throw new Error(`ViaCEP respondeu ${response.status}.`);

      const result = viaCepSchema.parse(await response.json());

      if ("erro" in result) return "NOT_FOUND";

      return {
        addressLine: result.logradouro,
        neighborhood: result.bairro,
        city: result.localidade,
        state: result.uf,
      };
    },
  },
  {
    name: "BrasilAPI",
    url: (postalCode) => `https://brasilapi.com.br/api/cep/v1/${postalCode}`,
    async parse(response) {
      if (response.status === 404) return "NOT_FOUND";

      if (!response.ok) throw new Error(`BrasilAPI respondeu ${response.status}.`);

      const result = brasilApiSchema.parse(await response.json());

      return {
        addressLine: result.street ?? "",
        neighborhood: result.neighborhood ?? "",
        city: result.city,
        state: result.state,
      };
    },
  },
];

async function ask(provider: Provider, postalCode: string, request: Request) {
  try {
    const response = await request(provider.url(postalCode), {
      signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
    });

    return await provider.parse(response);
  } catch (error) {
    logger.warn({ err: error, provider: provider.name }, "Um serviço de CEP falhou.");

    throw error;
  }
}

async function found(answer: Promise<ProviderResult>) {
  const result = await answer;

  if (result === "NOT_FOUND") throw new Error("CEP não encontrado.");

  return result;
}

export async function lookupPostalCode(
  input: string,
  request: Request = fetch
): Promise<PostalAddressDTO> {
  const postalCode = z
    .string()
    .regex(/^\d{8}$/, "Informe os 8 números do CEP.")
    .parse(input);
  const answers = providers.map((provider) => ask(provider, postalCode, request));

  try {
    return await Promise.any(answers.map(found));
  } catch {
    const results = await Promise.allSettled(answers);

    if (results.some((result) => result.status === "fulfilled" && result.value === "NOT_FOUND"))
      throw new AppError(
        404,
        "POSTAL_CODE_NOT_FOUND",
        "Não encontramos esse CEP. Confira os números ou preencha o endereço abaixo."
      );

    throw new AppError(
      502,
      "POSTAL_CODE_UNAVAILABLE",
      "Não conseguimos buscar o CEP agora. Você pode preencher o endereço abaixo."
    );
  }
}
