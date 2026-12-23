import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Calculator, HandCoins, ShieldCheck, Sparkles } from "lucide-react";
import { Hero } from "@/components/home/hero";
import { OfferStrip } from "@/components/marketing/offer-strip";
import { FestiveDeals } from "@/components/marketing/festive-deals";
import { ProductCard } from "@/components/product/product-card";
import { Reveal, MaskedMedia, SplitHeading } from "@/components/motion/reveal";
import { ScrollSequence } from "@/components/motion/scroll-sequence";
import { Button } from "@/components/ui/button";
import { SectionHeading, StatBlock } from "@/components/ui/section";
import { CATALOG, getFeaturedProducts } from "@/lib/data/catalog";
import { averageRating, reviewCount } from "@/lib/data/reviews";
import { listPublishedReviews } from "@/lib/repository/engagement";
import { ReviewMarquee, AnimatedStars, CountUp } from "@/components/reviews/review-marquee";
import { COMPANY, COUNTRIES } from "@/lib/constants";
import { BrandConstellation } from "@/components/backgrounds/brand-constellation";

const FRAMES = [
  {
    eyebrow: "Sourcing",
    title: "Only devices we would carry ourselves.",
    copy: "Every unit is inspected in Mombasa: battery health, display, housing, cameras, and biometrics are checked before a device is listed.",
    stat: "18-point",
    statLabel: "Inspection protocol"
  },
  {
    eyebrow: "Verification",
    title: "IMEI and warranty, in writing.",
    copy: "Your device arrives with a verified IMEI record and a warranty certificate attached to a branded pro-forma invoice.",
    stat: "100%",
    statLabel: "IMEI verified"
  },
  {
    eyebrow: "Delivery",
    title: "From Mombasa to your city.",
    copy: "Same-day delivery in Mombasa and delivery within 24 hours to all seven regional markets. Rest-of-world orders travel by DHL Express or FedEx.",
    stat: "24h",
    statLabel: "Regional delivery window"
  }
];

const TRUST = [
  { icon: ShieldCheck, title: "Authenticity guaranteed", copy: "IMEI verification and a written warranty certificate with every order." },
  { icon: HandCoins, title: "Trade-in credited fairly", copy: "Transparent valuation bands, confirmed by our team before you commit." },
  { icon: Calculator, title: "Installments that fit", copy: "Flexible deposits and 3–24 month plans, calculated in your own currency." },
  { icon: Sparkles, title: "Personal specialist", copy: "One WhatsApp thread from selection to delivery — no call centres." }
];

export default async function HomePage() {
  const reviews = await listPublishedReviews();
  const rating = averageRating(reviews);
  const featured = getFeaturedProducts(8);
  const hero1 = featured[0];
  const regionalMarkets = COUNTRIES.filter((country) => country.code !== "US").length;
  const samsungLine = CATALOG.filter((product) => product.brand === "Samsung").slice(0, 3);
  const appleLine = CATALOG.filter((product) => product.brand === "Apple").slice(0, 3);

  return (
    <>
      <Hero />
      <OfferStrip />
      <FestiveDeals products={CATALOG} />

      {/* Featured edit */}
      <section className="container-luxury py-20 sm:py-28">
        <SectionHeading
          eyebrow="The edit · 2026"
          title={
            <>
              The current edit.
              <br />
              <span className="text-ivory/35">Zero compromises.</span>
            </>
          }
          description="The flagships our clients ask for most — each available brand-new or certified pre-owned, in every storage and finish we stock."
          action={
            <Button asChild variant="outline">
              <Link href="/shop">
                View all {CATALOG.length} devices <ArrowRight className="size-4" />
              </Link>
            </Button>
          }
        />
        <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-6 lg:grid-cols-4">
          {featured.slice(0, 4).map((product, index) => (
            <ProductCard key={product.id} product={product} index={index} priority={index < 2} />
          ))}
        </div>
      </section>

      {/* Editorial split */}
      <section className="relative overflow-hidden border-y border-white/8 bg-graphite py-20 sm:py-28">
        <div className="pointer-events-none absolute right-0 top-1/2 size-[520px] -translate-y-1/2 rounded-full bg-champagne/[0.06] blur-[140px]" />
        <div className="container-luxury relative grid items-center gap-12 lg:grid-cols-2">
          <MaskedMedia className="order-2 rounded-[28px] lg:order-1">
            <div className="relative aspect-[4/5] w-full sm:aspect-[5/4] lg:aspect-[4/5]">
              <Image
                src={hero1?.image ?? "/images/hero-duo.webp"}
                alt={hero1?.name ?? "Featured iPhone"}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between">
                <div>
                  <p className="eyebrow">Signature piece</p>
                  <p className="mt-2 text-lg tracking-tight">{hero1?.name}</p>
                </div>
                <Button asChild size="icon" variant="primary" aria-label={`View ${hero1?.name}`}>
                  <Link href={`/product/${hero1?.slug}`}>
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </MaskedMedia>

          <div className="order-1 lg:order-2">
            <p className="eyebrow">Why MAHANDI</p>
            <SplitHeading
              as="h2"
              text="We sell the device you asked for."
              className="display mt-5 text-balance text-[clamp(2.1rem,4.6vw,3.6rem)]"
            />
            <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-ivory/55">
              No substitutions, no surprise revisions, no grey-market ambiguity. You choose the exact storage, finish,
              and condition — we confirm it in writing, then deliver it.
            </p>
            <div className="mt-10 grid gap-5 sm:grid-cols-2">
              {TRUST.map((item) => (
                <Reveal key={item.title} className="group rounded-2xl border border-white/8 bg-white/[0.02] p-5 transition-colors hover:border-champagne/25">
                  <item.icon className="size-5 text-champagne" />
                  <h3 className="mt-4 text-[14.5px] font-medium text-ivory">{item.title}</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-ivory/45">{item.copy}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Scroll sequence */}
      <ScrollSequence frames={FRAMES} />

      {/* Brand rails, with a constellation that forms an iPhone, then a Galaxy */}
      <section className="relative overflow-hidden">
        <div className="container-luxury relative py-20 sm:py-28">
          <BrandConstellation />
          <div className="grid gap-16 lg:grid-cols-2">
            <div>
              <SectionHeading
                eyebrow="Apple"
                title="iPhone, considered."
                description="From the titanium Pro line to the compact SE — every iPhone variant we stock, with true Kenyan pricing."
              />
              <div className="mt-8 grid grid-cols-3 gap-3">
                {appleLine.map((product, index) => (
                  <ProductCard key={product.id} product={product} index={index} />
                ))}
              </div>
              <Button asChild variant="ghost" className="mt-5 px-0 text-champagne hover:bg-transparent">
                <Link href="/iphone">
                  All iPhone models <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </div>
            <div>
              <SectionHeading
                eyebrow="Samsung"
                title="Galaxy, expanded."
                description="Ultra flagships, foldables, and the mid-range A-series — sourced and verified for regional networks."
              />
              <div className="mt-8 grid grid-cols-3 gap-3">
                {samsungLine.map((product, index) => (
                  <ProductCard key={product.id} product={product} index={index} />
                ))}
              </div>
              <Button asChild variant="ghost" className="mt-5 px-0 text-champagne hover:bg-transparent">
                <Link href="/samsung">
                  All Galaxy models <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Trade-in / installments */}
      <section className="border-y border-white/8 bg-graphite">
        <div className="container-luxury grid divide-y divide-white/8 py-4 md:grid-cols-2 md:divide-x md:divide-y-0">
          {[
            {
              eyebrow: "Trade-in",
              title: "Your old phone is the deposit.",
              copy: "Answer four questions and receive an indicative credit range instantly. Our team confirms the final value in Mombasa or by video inspection.",
              href: "/trade-in",
              cta: "Value my device"
            },
            {
              eyebrow: "Installments",
              title: "Own it in months, not years.",
              copy: "Choose your deposit and term, see the exact monthly amount in your currency, then apply with a specialist.",
              href: "/installments",
              cta: "Calculate a plan"
            }
          ].map((block) => (
            <div key={block.eyebrow} className="group px-0 py-10 md:px-10 md:py-14">
              <p className="eyebrow">{block.eyebrow}</p>
              <h3 className="display mt-4 text-balance text-[clamp(1.7rem,3vw,2.4rem)]">{block.title}</h3>
              <p className="mt-4 max-w-md text-[14px] leading-relaxed text-ivory/50">{block.copy}</p>
              <Link
                href={block.href}
                className="mt-7 inline-flex items-center gap-2 text-[13.5px] text-champagne-light transition-colors hover:text-champagne"
              >
                {block.cta}
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Stats + reviews */}
      <section className="container-luxury py-20 sm:py-28">
        <div className="grid gap-10 md:grid-cols-4">
          <StatBlock
            value={`${regionalMarkets} + 1`}
            label="Markets"
            hint={`${regionalMarkets} regional markets plus worldwide USD delivery.`}
          />
          {rating !== null ? (
            <StatBlock value={`${rating.toFixed(1)}/5`} label="Client rating" hint={`From ${reviewCount(reviews.length)} by customers.`} />
          ) : (
            <StatBlock value="12 mo" label="Warranty" hint="On brand-new devices; 6 months on certified pre-owned." />
          )}
          <StatBlock value="24h" label="Delivery" hint="Within 24 hours to all seven regional markets." />
          <StatBlock value="18-pt" label="Inspection" hint="Battery, display, housing, cameras, biometrics." />
        </div>

        {rating !== null ? (
          <div className="mt-16">
            <SectionHeading eyebrow="Client stories" title="Trust, in their words." />
            <div className="mt-6 flex flex-wrap items-center gap-3 text-[13px] text-ivory/60">
              <span className="text-[28px] font-medium text-ivory">
                <CountUp value={rating} decimals={1} />
              </span>
              <AnimatedStars rating={rating} size="size-4" />
              <span>from {reviewCount(reviews.length)}</span>
            </div>
            <div className="mt-8">
              <ReviewMarquee reviews={reviews} />
            </div>
            <Link
              href="/reviews"
              className="mt-8 inline-flex items-center gap-2 text-[13px] text-champagne-light transition-colors hover:text-champagne"
            >
              Read every review <ArrowRight className="size-3.5" />
            </Link>
          </div>
        ) : null}
      </section>

      {/* CTA */}
      <section className="container-luxury pb-24">
        <div className="relative overflow-hidden rounded-[32px] border border-white/10">
          <Image src={hero1?.image ?? "/images/hero-duo.webp"} alt="" fill sizes="100vw" className="object-cover opacity-35" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/80 to-ink/40" />
          <div className="relative px-6 py-16 text-center sm:px-16 sm:py-24">
            <p className="eyebrow">Personal service</p>
            <h2 className="display mx-auto mt-5 max-w-2xl text-balance text-[clamp(2rem,4.6vw,3.6rem)]">
              Tell us the device. We&apos;ll handle the rest.
            </h2>
            <p className="mx-auto mt-5 max-w-md text-[14.5px] leading-relaxed text-ivory/55">
              Speak with a specialist in Mombasa about exact configuration, local pricing, payment method, and delivery to{" "}
              your city.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild variant="whatsapp" size="lg">
                <a href={`${COMPANY.whatsappBase}?text=${encodeURIComponent("Hello MAHANDI! I'd like help choosing a device.")}`} target="_blank" rel="noopener noreferrer">
                  Chat on WhatsApp
                </a>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href={COMPANY.callUrl}>Call {COMPANY.phoneDisplay}</a>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}