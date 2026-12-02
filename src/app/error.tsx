"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[mahandi] page error", error);
  }, [error]);

  return (
    <div className="grid min-h-[70svh] place-items-center px-5 pt-[68px]">
      <div className="max-w-md text-center">
        <p className="eyebrow">Something went wrong</p>
        <h1 className="display mt-4 text-[clamp(1.9rem,4vw,2.8rem)]">We hit a snag.</h1>
        <p className="mt-4 text-[13.5px] leading-relaxed text-ivory/50">
          The page could not load. Try again — or reach our team on WhatsApp and we will help immediately.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Button variant="primary" onClick={reset}>Try again</Button>
          <Button asChild variant="outline">
            <Link href="/">Return home</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}