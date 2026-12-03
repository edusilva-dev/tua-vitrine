import type { Metadata } from "next";
import { Geist_Mono, Inter, Montserrat } from "next/font/google";

import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { BRAND_DESCRIPTION, BRAND_NAME, HOME_TITLE } from "@/lib/brand";
import { getEnv } from "@/lib/server/env";
import { cn } from "@/lib/utils";
import { AnalyticsConsent } from "@/modules/observability/components/analytics-consent";

const montserratHeading = Montserrat({ subsets: ["latin"], variable: "--font-heading" });

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(getEnv().APP_URL),
    applicationName: BRAND_NAME,
    title: { default: BRAND_NAME, template: `%s | ${BRAND_NAME}` },
    description: BRAND_DESCRIPTION,
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: BRAND_NAME,
      title: HOME_TITLE,
      description: BRAND_DESCRIPTION,
      images: [{ url: "/og", width: 1200, height: 630, alt: HOME_TITLE }],
    },
    twitter: {
      card: "summary_large_image",
      title: HOME_TITLE,
      description: BRAND_DESCRIPTION,
      images: ["/og"],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontMono.variable,
        "font-sans",
        inter.variable,
        montserratHeading.variable
      )}
    >
      <body>
        <ThemeProvider defaultTheme="light">
          <Toaster />
          {children}
          <AnalyticsConsent />
        </ThemeProvider>
      </body>
    </html>
  );
}
