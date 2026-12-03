import "server-only";
import type { MetadataRoute } from "next";

// "$" fixa o fim do caminho para não bloquear lojas cujo slug começa com o mesmo prefixo.
const PRIVATE_PATHS = [
  "/admin$",
  "/admin/",
  "/super-admin$",
  "/super-admin/",
  "/api/",
  "/vitrine$",
  "/sentry-tunnel$",
];

export function buildRobots(
  input: Record<string, string | undefined>,
  appUrl: string
): MetadataRoute.Robots {
  const indexable = input.VERCEL !== "1" || input.VERCEL_ENV === "production";

  if (!indexable) return { rules: { userAgent: "*", disallow: "/" } };

  return {
    rules: { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS },
    sitemap: `${appUrl.replace(/\/$/, "")}/sitemap.xml`,
  };
}
