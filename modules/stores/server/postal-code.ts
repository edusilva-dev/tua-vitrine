import "server-only";
import { z } from "zod";
import { AppError } from "@/lib/server/http";
import { logger } from "@/lib/server/logger";
import { brazilianStateSchema, type PostalAddressDTO } from "../contracts";

const LOOKUP_TIMEOUT_MS = 5000;

const viaCepSchema = z.union([
  z.object({ erro: z.union([z.literal("true"), z.literal(true)]) }),
  z.object({
    logradouro: z.string(),
    bairro: z.string(),
    localidade: z.string().min(1),
    uf: brazilianStateSchema,
  }),
]);

export async function lookupPostalCode(
  input: string,
  request: (url: string, init: RequestInit) => Promise<Response> = fetch
): Promise<PostalAddressDTO> {
  const postalCode = z
    .string()
    .regex(/^\d{8}$/, "Informe os 8 números do CEP.")
    .parse(input);
  let result: z.infer<typeof viaCepSchema>;

  try {
    const response = await request(`https://viacep.com.br/ws/${postalCode}/json/`, {
      signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
    });

    if (!response.ok) throw new Error(`ViaCEP respondeu ${response.status}.`);

    result = viaCepSchema.parse(await response.json());
  } catch (error) {
    logger.warn({ err: error }, "A busca de CEP falhou.");

    throw new AppError(
      502,
      "POSTAL_CODE_UNAVAILABLE",
      "Não conseguimos buscar o CEP agora. Você pode preencher o endereço abaixo."
    );
  }

  if ("erro" in result)
    throw new AppError(
      404,
      "POSTAL_CODE_NOT_FOUND",
      "Não encontramos esse CEP. Confira os números ou preencha o endereço abaixo."
    );

  return {
    addressLine: result.logradouro,
    neighborhood: result.bairro,
    city: result.localidade,
    state: result.uf,
  };
}
