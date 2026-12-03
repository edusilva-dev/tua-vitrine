import "server-only";
import { ImageResponse } from "next/og";
import { BRAND_NAME } from "@/lib/brand";

export const OG_IMAGE_SIZE = { width: 1200, height: 630 };

// Satori não lê variáveis CSS; valores espelham os tokens brand-* de app/globals.css.
const colors = {
  forest: "#183c3d",
  forestDeep: "#102f30",
  lime: "#d5e9bc",
  mist: "#dfe8dc",
};

export function renderOgImage({
  eyebrow,
  title,
  subtitle,
  cacheSeconds,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  cacheSeconds: number;
}) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: `linear-gradient(135deg, ${colors.forest} 0%, ${colors.forestDeep} 100%)`,
        color: colors.mist,
      }}
    >
      <div style={{ display: "flex", fontSize: 30, color: colors.lime, letterSpacing: 1 }}>
        {eyebrow}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div
          style={{
            display: "flex",
            fontSize: title.length > 32 ? 64 : 84,
            fontWeight: 700,
            lineHeight: 1.05,
            color: "white",
          }}
        >
          {title}
        </div>
        <div style={{ display: "flex", fontSize: 34, lineHeight: 1.3, maxWidth: 960 }}>
          {subtitle}
        </div>
      </div>
      <div style={{ display: "flex", fontSize: 26, color: colors.lime }}>{BRAND_NAME}</div>
    </div>,
    {
      ...OG_IMAGE_SIZE,
      headers: {
        "Cache-Control": `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}`,
      },
    }
  );
}
