import { describe, expect, test } from "bun:test";
import { BRAND_INSTAGRAM_URL } from "@/lib/brand";
import { buildOrganizationJsonLd, serializeJsonLd } from "@/lib/structured-data";

describe("dados estruturados da página inicial", () => {
  test("descreve a organização com o perfil do Instagram em sameAs", () => {
    const data = buildOrganizationJsonLd("https://vitrine.example/");

    expect(data["@type"]).toBe("Organization");
    expect(data.name).toBe("tua vitrine");
    expect(data.url).toBe("https://vitrine.example/");
    expect(data.logo).toBe("https://vitrine.example/apple-icon.png");
    expect(data.sameAs).toEqual([BRAND_INSTAGRAM_URL]);
    expect(BRAND_INSTAGRAM_URL).toBe("https://www.instagram.com/tua.vitrine/");
  });

  test("escapa < para não fechar a tag script", () => {
    const json = serializeJsonLd({ name: "</script><script>alert(1)</script>" });

    expect(json).not.toContain("<");
    expect(JSON.parse(json)).toEqual({ name: "</script><script>alert(1)</script>" });
  });
});
