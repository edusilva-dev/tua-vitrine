import { afterEach, describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";
import { config, proxy } from "@/proxy";

const originalBypass = process.env.E2E_AUTH_BYPASS;

afterEach(() => {
  if (originalBypass === undefined) {
    delete process.env.E2E_AUTH_BYPASS;

    return;
  }

  process.env.E2E_AUTH_BYPASS = originalBypass;
});

describe("proxy do painel", () => {
  test("mantém o acesso no fluxo isolado de interface", () => {
    process.env.E2E_AUTH_BYPASS = "1";

    const response = proxy(new NextRequest("http://localhost:3000/admin/products"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  test("redireciona navegação sem sessão e preserva somente o destino interno", () => {
    delete process.env.E2E_AUTH_BYPASS;

    const response = proxy(
      new NextRequest("https://tuavitrine.com.br/admin/products?page=2&next=https://evil.example")
    );
    const location = new URL(response.headers.get("location") ?? "");

    expect(response.status).toBe(307);
    expect(location.origin).toBe("https://tuavitrine.com.br");
    expect(location.pathname).toBe("/entrar");
    expect(location.searchParams.get("callbackURL")).toBe(
      "/admin/products?page=2&next=https://evil.example"
    );
  });

  test("permite a antecipação quando o cookie de sessão está presente", () => {
    delete process.env.E2E_AUTH_BYPASS;

    const response = proxy(
      new NextRequest("https://tuavitrine.com.br/admin", {
        headers: { cookie: "__Secure-better-auth.session_token=opaque-session-token" },
      })
    );

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  test("protege o atalho /vitrine do lojista sem afetar as lojas públicas", () => {
    delete process.env.E2E_AUTH_BYPASS;

    const response = proxy(new NextRequest("https://tuavitrine.com.br/vitrine"));
    const location = new URL(response.headers.get("location") ?? "");

    expect(config.matcher).toContain("/vitrine");
    expect(config.matcher).not.toContain("/:slug");
    expect(response.status).toBe(307);
    expect(location.pathname).toBe("/entrar");
    expect(location.searchParams.get("callbackURL")).toBe("/vitrine");
  });
});
