import { describe, expect, test } from "bun:test";
import { GUIDES_PATH, guideMetadata, guides, nicheGuides } from "@/modules/landing/guides";
import { landingPages } from "@/modules/landing/pages";
import { reservedSlugs } from "@/modules/stores/contracts";

describe("guias de catálogo digital", () => {
  test("nenhuma loja pode usar o endereço dos guias", () => {
    expect(reservedSlugs).toContain(GUIDES_PATH.slice(1));
  });

  test("cada guia tem endereço, título, descrição e conteúdo próprios", () => {
    for (const values of [
      guides.map((guide) => guide.path),
      guides.map((guide) => guide.title),
      guides.map((guide) => guide.description),
      guides.map((guide) => guide.heading),
      guides.flatMap((guide) => guide.sections.map((section) => section.title)),
    ])
      expect(new Set(values).size).toBe(values.length);

    for (const guide of nicheGuides) expect(guide.path).toBe(`${GUIDES_PATH}/${guide.page}`);

    expect(["home", ...guides.map((guide) => guide.page)].sort()).toEqual([...landingPages].sort());
  });

  test("título e descrição cabem no resultado de busca e o canonical é o do guia", () => {
    for (const guide of guides) {
      const metadata = guideMetadata(guide);

      expect(`${guide.title} | tua vitrine`.length).toBeLessThanOrEqual(65);
      expect(guide.description.length).toBeLessThanOrEqual(160);
      expect(metadata.alternates?.canonical).toBe(guide.path);
      expect(metadata.openGraph).toMatchObject({ url: guide.path, title: guide.title });
    }
  });
});
