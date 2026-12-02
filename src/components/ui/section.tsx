import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  className,
  action
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: string;
  align?: "left" | "center";
  className?: string;
  action?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-5",
        align === "center" ? "items-center text-center" : "md:flex-row md:items-end md:justify-between",
        className
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow ? <p className="eyebrow mb-4">{eyebrow}</p> : null}
        <h2 className="display text-balance text-[clamp(2rem,4.6vw,3.65rem)]">{title}</h2>
        {description ? (
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ivory/55 data-[center=true]:mx-auto" data-center={align === "center"}>
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function StatBlock({ value, label, hint }: { value: string; label: string; hint?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="display text-[clamp(1.9rem,3vw,2.6rem)] text-ivory">{value}</span>
      <span className="text-[11px] uppercase tracking-[0.22em] text-champagne/85">{label}</span>
      {hint ? <span className="text-[13px] leading-relaxed text-ivory/45">{hint}</span> : null}
    </div>
  );
}