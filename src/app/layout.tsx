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
import { siteOrigin } from "@/lib/utils";
import { PromoProvider } from "@/store/promotions";
import { getPromoConfig } from "@/lib/repository/promotions";
import { livePromotions } from "@/lib/promotions";
import { AnnouncementBar } from "@/components/marketing/announcement-bar";
import { getActiveBonus } from "@/lib/repository/spin";
import { InteractionLayer } from "@/components/layout/interaction-layer";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { SocialProof } from "@/components/marketing/social-proof";
import { AmbientBackground } from "@/components/layout/ambient-background";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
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
    "Galaxy S26 Ultra Kenya",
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
  const [rates, user, promoConfig] = await Promise.all([getRateSettings(), getSessionUser(), getPromoConfig()]);
  const hasBanner = livePromotions(promoConfig).some((promotion) => promotion.showBanner);
  const bonus = user ? await getActiveBonus(user.id).catch(() => null) : null;
  const region = await getServerRegion({ profileCountry: user?.countryCode });

  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      style={{ "--promo-h": hasBanner ? "36px" : "0px" } as React.CSSProperties}
      suppressHydrationWarning
    >
      <body>
        <PromoProvider config={promoConfig} bonus={bonus}>
        <AmbientBackground />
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
          <AnnouncementBar />
          <SiteHeader user={user ? { fullName: user.fullName, role: user.role, email: user.email } : null} />
          <main id="main">{children}</main>
          <SiteFooter />
          <MobileTabBar signedIn={Boolean(user)} />
          <ChatWidget user={user ? { id: user.id, fullName: user.fullName } : null} />
          <InteractionLayer />
          <SocialProof />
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
        </PromoProvider>
      </body>
    </html>
  );
}