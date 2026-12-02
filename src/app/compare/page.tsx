import type { Metadata } from "next";
import { PageHero } from "@/components/layout/page-hero";
import { CompareTool } from "@/components/tools/compare-tool";
import { CATALOG } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Compare iPhone & Samsung devices",
  description: "Compare display, chipset, camera, battery and price side by side across the MAHANDI iPhone and Samsung collection."
};

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ device?: string }> }) {
  const { device } = await searchParams;

  return (
    <div className="pt-[68px]">
      <PageHero
        eyebrow="Compare"
        title="Two devices. One decision."
        description="Put any two models side by side — specifications, configurations, and live pricing in your currency."
      />
      <section className="container-luxury py-10">
        <CompareTool initialSlug={device} products={CATALOG} />
      </section>
    </div>
  );
}