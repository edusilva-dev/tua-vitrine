import { expect, test } from "bun:test";

test("nenhuma rota pode ser exibida dentro de outro site", async () => {
  const config = (await Bun.file("vercel.json").json()) as {
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };
  const everyRoute = config.headers.find((rule) => rule.source === "/(.*)");
  const values = Object.fromEntries(
    everyRoute?.headers.map(({ key, value }) => [key, value]) ?? []
  );

  expect(values["X-Frame-Options"]).toBe("DENY");
  expect(values["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
});
