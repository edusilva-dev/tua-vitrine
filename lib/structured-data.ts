import { BRAND_DESCRIPTION, BRAND_INSTAGRAM_URL, BRAND_NAME } from "@/lib/brand";

export function buildOrganizationJsonLd(appUrl: string) {
  const origin = appUrl.replace(/\/$/, "");

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: BRAND_NAME,
    url: `${origin}/`,
    logo: `${origin}/apple-icon.png`,
    description: BRAND_DESCRIPTION,
    sameAs: [BRAND_INSTAGRAM_URL],
  };
}

export function serializeJsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
