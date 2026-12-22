import type { MetadataRoute } from "next";
import { getEnv } from "@/lib/server/env";
import { guides } from "@/modules/landing/guides";
import { listPublicStoreSlugs } from "@/modules/stores/server/service";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getEnv().APP_URL.replace(/\/$/, "");
  const stores = await listPublicStoreSlugs();

  return [
    { url: `${origin}/`, changeFrequency: "weekly", priority: 1 },
    ...guides.map((guide) => ({
      url: `${origin}${guide.path}`,
      lastModified: guide.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...stores.map((store) => ({
      url: `${origin}/${store.slug}`,
      lastModified: store.updatedAt,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
