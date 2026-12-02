import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="grid min-h-[calc(100svh-68px)] place-items-center px-5 pt-[68px]">
      <div className="max-w-md text-center">
        <p className="eyebrow">404</p>
        <h1 className="display mt-4 text-[clamp(2.2rem,5vw,3.4rem)]">This page has moved on.</h1>
        <p className="mt-4 text-[14px] leading-relaxed text-ivory/50">
          The device or page you were looking for is not here. Explore the current collection, or ask a specialist to source
          exactly what you need.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild variant="primary">
            <Link href="/shop">Browse devices</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Return home</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}