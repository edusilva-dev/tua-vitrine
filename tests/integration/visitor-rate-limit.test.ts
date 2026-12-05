import { afterAll, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/server/db";
import { limitVisitor } from "@/lib/server/visitor-rate-limit";

const database = new URL(process.env.DATABASE_URL ?? "http://invalid");

if (
  !["localhost", "127.0.0.1", "db"].includes(database.hostname) ||
  database.pathname !== "/tuavitrine_test"
) {
  throw new Error("Testes de limite de visitantes exigem o banco tuavitrine_test.");
}

const prefix = `test-${randomUUID()}`;
const now = Date.now();

function attempt(scope: string, ip?: string, at = now, maximum = 3) {
  const headers = new Headers(ip ? { "x-real-ip": ip } : {});

  return limitVisitor(headers, `${prefix}:${scope}`, maximum, at).then(
    () => "allowed",
    (error: { status?: number }) => error.status
  );
}

afterAll(async () => {
  await db.rateLimit.deleteMany({ where: { key: { startsWith: `visitor:${prefix}:` } } });
});

test("limita requisições simultâneas do mesmo IP sem depender de cookie", async () => {
  const results = await Promise.all(
    Array.from({ length: 12 }, () => attempt("burst", "203.0.113.1"))
  );

  expect(results.filter((result) => result === "allowed")).toHaveLength(3);
  expect(results.filter((result) => result === 429)).toHaveLength(9);
});

test("separa IPs e escopos e libera após um minuto, mesmo com insistência", async () => {
  for (let index = 0; index < 3; index += 1) await attempt("window", "203.0.113.2");

  expect(await attempt("window", "203.0.113.2", now + 59_000)).toBe(429);
  expect(await attempt("window", "203.0.113.3")).toBe("allowed");
  expect(await attempt("other-store", "203.0.113.2")).toBe("allowed");
  expect(await attempt("window", "203.0.113.2", now + 60_000)).toBe("allowed");
});

test("agrupa endereços IPv6 da mesma rede /64", async () => {
  expect(await attempt("ipv6", "2001:db8::1", now, 1)).toBe("allowed");
  expect(await attempt("ipv6", "2001:0db8:0:0:abcd:1:2:3", now, 1)).toBe(429);
  expect(await attempt("ipv6", "2001:db8:0:1::1", now, 1)).toBe("allowed");
});

test("não grava o IP em texto puro e não limita sem proxy confiável", async () => {
  await attempt("privacy", "203.0.113.4");

  const rows = await db.rateLimit.findMany({
    where: { key: { startsWith: `visitor:${prefix}:privacy` } },
  });

  expect(rows).toHaveLength(1);
  expect(rows[0]?.key).not.toContain("203.0.113.4");

  for (let index = 0; index < 5; index += 1) expect(await attempt("no-proxy")).toBe("allowed");
});
