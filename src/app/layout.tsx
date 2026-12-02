import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { RegionProvider } from "@/store/region";
import { getServerRegion } from "@/lib/region";
import { getRateSettings } from "@/lib/rates";
import { getSessionUser } from "@/lib/auth";
import { ChatWidget } from "@/components/chat/chat-widget";
import { AnalyticsListener } from "@/components/analytics/analytics-listener";
import { Toaster } from "sonner";
import { COMPANY } from "@/lib/constants";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "MAHANDI TECH SUPPLIERS — iPhone & Samsung, Mombasa",
    template: "%s · MAHANDI TECH SUPPLIERS"
  },
  description:
    "Authentic iPhone and Samsung Galaxy devices, delivered across Kenya, Uganda, Rwanda, Zambia, Zimbabwe, Malawi, Tanzania and worldwide from Mombasa. Trade-in, installments, and personal specialist service.",
  keywords: [
    "iPhone Mombasa",
    "Samsung Kenya",
    "buy iPhone Kenya",
    "Galaxy S25 Ultra Kenya",
    "iPhone Uganda",
    "trade-in Kenya",
    "MAHANDI TECH SUPPLIERS"
  ],
  openGraph: {
    title: "MAHANDI TECH SUPPLIERS — iPhone & Samsung, Mombasa",
    description:
      "A considered collection of iPhone and Samsung Galaxy devices with specialist guidance, trade-in and installment options, delivered across East and Southern Africa.",
    type: "website",
    locale: "en_KE",
    siteName: COMPANY.name
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true }
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [region, rates, user] = await Promise.all([getServerRegion(), getRateSettings(), getSessionUser()]);

  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <body>
        <RegionProvider
          initialCountry={region.country.code}
          initialCity={region.city}
          rates={rates.rates}
          markupBps={rates.markupBps}
          rateSource={rates.source}
        >
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-ivory focus:px-4 focus:py-2 focus:text-ink"
          >
            Skip to content
          </a>
          <SiteHeader user={user ? { fullName: user.fullName, role: user.role } : null} />
          <main id="main">{children}</main>
          <SiteFooter />
          <ChatWidget user={user ? { id: user.id, fullName: user.fullName } : null} />
          <AnalyticsListener />
          <Toaster
            theme="dark"
            position="bottom-center"
            toastOptions={{
              style: {
                background: "#141416",
                border: "1px solid rgba(255,255,255,0.12)",
                color: "#f5f1e8"
              }
            }}
          />
        </RegionProvider>
      </body>
    </html>
  );
}