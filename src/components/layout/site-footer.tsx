import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone, ShieldCheck } from "lucide-react";
import { Logo } from "./logo";
import { COMPANY, COUNTRIES, NAV_LINKS } from "@/lib/constants";

const serviceLinks = [
  { href: "/trade-in", label: "Trade-in valuation" },
  { href: "/installments", label: "Installment plans" },
  { href: "/track", label: "Track an order" },
  { href: "/compare", label: "Compare devices" },
  { href: "/trust", label: "Warranty & authenticity" },
  { href: "/shipping", label: "Shipping & landed cost" },
  { href: "/refunds", label: "Refund policy" },
  { href: "/faq", label: "Frequently asked" }
];

const accountLinks = [
  { href: "/account", label: "My account" },
  { href: "/account/orders", label: "Order history" },
  { href: "/account/wishlist", label: "Wishlist" },
  { href: "/account/messages", label: "Messages" },
  { href: "/login", label: "Sign in" },
  { href: "/register", label: "Create account" }
];

export function SiteFooter() {
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-white/8 bg-graphite">
      <div className="pointer-events-none absolute -left-40 top-0 size-[420px] rounded-full bg-champagne/[0.045] blur-[120px]" />
      <div className="container-luxury relative pb-10 pt-16">
        <div className="grid gap-12 lg:grid-cols-[1.35fr_repeat(3,minmax(0,0.9fr))]">
          <div>
            <Logo sealPlacement="above" />
            <p className="mt-5 max-w-xs text-[13.5px] leading-relaxed text-ivory/45">
              Authentic Apple and Samsung devices, personally sourced and inspected in Mombasa, delivered across East and
              Southern Africa with specialist guidance at every step.
            </p>
            <div className="mt-6 space-y-3 text-[13px] text-ivory/55">
              <a href={COMPANY.whatsappBase} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 transition-colors hover:text-champagne">
                <MessageCircle className="size-4 text-champagne" /> {COMPANY.phoneDisplay}
              </a>
              <a href={COMPANY.callUrl} className="flex items-center gap-2.5 transition-colors hover:text-champagne">
                <Phone className="size-4 text-champagne" /> Call our team
              </a>
              <a href={COMPANY.emailUrl} className="flex items-center gap-2.5 transition-colors hover:text-champagne">
                <Mail className="size-4 text-champagne" /> {COMPANY.email}
              </a>
              <p className="flex items-center gap-2.5">
                <MapPin className="size-4 text-champagne" /> {COMPANY.location}
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-[11px] uppercase tracking-[0.24em] text-ivory/35">Collection</h3>
            <ul className="mt-5 space-y-3">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-[13.5px] text-ivory/60 transition-colors hover:text-ivory">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] uppercase tracking-[0.24em] text-ivory/35">Service</h3>
            <ul className="mt-5 space-y-3">
              {serviceLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-[13.5px] text-ivory/60 transition-colors hover:text-ivory">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] uppercase tracking-[0.24em] text-ivory/35">Account</h3>
            <ul className="mt-5 space-y-3">
              {accountLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-[13.5px] text-ivory/60 transition-colors hover:text-ivory">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-14 rounded-2xl border border-white/8 bg-white/[0.02] p-5">
          <p className="text-[11px] uppercase tracking-[0.22em] text-ivory/35">We deliver to</p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            {COUNTRIES.filter((country) => country.code !== "US").map((country) => (
              <span key={country.code} className="text-[13px] text-ivory/55">
                <span aria-hidden className="mr-1.5">{country.flag}</span>
                {country.name} · {country.currency}
              </span>
            ))}
            <span className="text-[13px] text-ivory/55">🌍 Rest of world · USD</span>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-4 border-t border-white/8 pt-6 text-[11.5px] text-ivory/35 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} {COMPANY.name}. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="flex items-center gap-1.5 text-emerald-300/70">
              <ShieldCheck className="size-3.5" /> IMEI verification & warranty workflow
            </span>
            <Link href="/trust" className="transition-colors hover:text-ivory/70">Trust centre</Link>
            <Link href="/privacy" className="transition-colors hover:text-ivory/70">Privacy</Link>
            <Link href="/terms" className="transition-colors hover:text-ivory/70">Terms</Link>
          </div>
        </div>
        <p className="mt-4 text-[10.5px] leading-relaxed text-ivory/25">
          Apple and iPhone are trademarks of Apple Inc. Samsung and Galaxy are trademarks of Samsung Electronics Co., Ltd.
          {" "}MAHANDI TECH SUPPLIERS is an independent retailer and is not affiliated with or endorsed by these companies.
          Product imagery is illustrative; the final finish and packaging are confirmed in writing before payment.
        </p>
      </div>
    </footer>
  );
}