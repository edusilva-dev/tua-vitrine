import type { Metadata } from "next";
import { Geist_Mono, Inter, Montserrat } from "next/font/google";

import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { getEnv } from "@/lib/server/env";
import { cn } from "@/lib/utils";
import { AnalyticsConsent } from "@/modules/observability/components/analytics-consent";

const montserratHeading = Montserrat({ subsets: ["latin"], variable: "--font-heading" });

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

const SITE_NAME = "tua vitrine";
const SITE_DESCRIPTION =
  "Sua loja online, simples e do seu jeito. Catálogo de produtos e atendimento pelo WhatsApp.";

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(getEnv().APP_URL),
    applicationName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: SITE_NAME,
      title: SITE_NAME,
      description: SITE_DESCRIPTION,
    },
    twitter: { card: "summary", title: SITE_NAME, description: SITE_DESCRIPTION },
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
