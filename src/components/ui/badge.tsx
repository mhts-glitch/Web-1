import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-[0.16em]",
  {
    variants: {
      variant: {
        default: "border-white/15 bg-white/[0.05] text-ivory/80",
        gold: "border-champagne/35 bg-champagne/10 text-champagne-light",
        success: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
        warning: "border-amber-400/30 bg-amber-400/10 text-amber-200",
        danger: "border-red-400/30 bg-red-400/10 text-red-200",
        muted: "border-white/10 bg-white/[0.02] text-ivory/50"
      }
    },
    defaultVariants: { variant: "default" }
  }
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };