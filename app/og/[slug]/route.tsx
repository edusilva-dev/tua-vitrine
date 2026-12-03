import { renderOgImage } from "@/lib/server/og-image";
import { listStoreHighlights } from "@/modules/catalog/server/service";
import { formatHighlights } from "@/modules/storefront/metadata";
import { getStoreBySlug } from "@/modules/stores/server/service";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: RouteContext<"/og/[slug]">) {
  const { slug } = await params;
  const store = await getStoreBySlug(slug);

  if (store?.status !== "ACTIVE") return new Response(null, { status: 404 });

  const highlights = await listStoreHighlights({ storeId: store.id });

  return renderOgImage({
    eyebrow: "Catálogo online",
    title: store.name,
    subtitle: highlights.length
      ? `${formatHighlights(highlights)}. Peça pelo WhatsApp.`
      : "Escolha seus produtos e faça o pedido pelo WhatsApp.",
    cacheSeconds: 3_600,
  });
}
