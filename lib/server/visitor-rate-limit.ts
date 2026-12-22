import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { isIPv6 } from "node:net";
import { ipAddress } from "@vercel/functions";
import { db } from "./db";
import { getEnv } from "./env";
import { AppError } from "./http";

const WINDOW_MILLISECONDS = 60_000;

// Um único assinante IPv6 costuma controlar um /64 inteiro.
function networkOf(ip: string): string {
  if (!isIPv6(ip) || ip.includes(".")) return ip;

  const [head = "", tail] = ip.toLowerCase().split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const zeros = tail === undefined ? 0 : 8 - start.length - end.length;

  return [...start, ...Array<string>(zeros).fill("0"), ...end]
    .slice(0, 4)
    .map((group) => Number.parseInt(group, 16).toString(16))
    .join(":");
}

/**
 * Limita por IP em todas as instâncias. O cookie anônimo não serve como chave única porque basta
 * omiti-lo para ganhar outra sessão. Sem proxy confiável (local) não há IP e o limite não se aplica.
 */
export async function limitVisitor(
  headers: Headers,
  scope: string,
  maximum: number,
  now = Date.now()
): Promise<void> {
  const ip = ipAddress(headers);

  if (!ip) return;

  const network = createHmac("sha256", getEnv().BETTER_AUTH_SECRET)
    .update(networkOf(ip))
    .digest("hex");
  const key = `visitor:${scope}:${network}`;
  const expired = BigInt(now - WINDOW_MILLISECONDS);
  const [entry] = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" AS current ("id", "key", "count", "lastRequest")
    VALUES (${randomUUID()}, ${key}, 1, ${BigInt(now)})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN current."lastRequest" <= ${expired} THEN 1 ELSE current."count" + 1 END,
      "lastRequest" = CASE
        WHEN current."lastRequest" <= ${expired} THEN EXCLUDED."lastRequest"
        ELSE current."lastRequest"
      END
    RETURNING "count"
  `;

  if (entry && entry.count > maximum)
    throw new AppError(429, "RATE_LIMIT", "Aguarde um minuto antes de tentar novamente.");
}
