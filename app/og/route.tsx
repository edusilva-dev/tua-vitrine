import { BRAND_NAME, BRAND_TAGLINE } from "@/lib/brand";
import { renderOgImage } from "@/lib/server/og-image";

export function GET() {
  return renderOgImage({
    eyebrow: "Comece grátis, sem cartão",
    title: BRAND_TAGLINE,
    subtitle: `Monte o catálogo digital da sua loja com a ${BRAND_NAME}.`,
    cacheSeconds: 86_400,
  });
}
