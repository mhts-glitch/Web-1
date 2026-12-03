import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "ripple-host relative isolate overflow-hidden inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-all duration-300 disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ink [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-ivory text-ink hover:bg-white shadow-[0_10px_40px_-12px_rgba(245,241,232,0.45)] hover:shadow-[0_16px_50px_-12px_rgba(245,241,232,0.6)]",
        gold: "bg-champagne text-ink hover:bg-champagne-light shadow-[0_12px_40px_-14px_rgba(200,171,116,0.75)]",
        outline: "border border-white/20 bg-white/[0.02] text-ivory hover:border-champagne/60 hover:bg-white/[0.06]",
        ghost: "text-ivory/80 hover:bg-white/[0.06] hover:text-ivory",
        whatsapp: "bg-[#1fa855] text-white hover:bg-[#25c062] shadow-[0_12px_40px_-14px_rgba(31,168,85,0.8)]",
        danger: "bg-red-500/15 text-red-200 border border-red-400/30 hover:bg-red-500/25"
      },
      size: {
        sm: "h-9 px-4 text-[13px]",
        md: "h-11 px-5",
        lg: "h-[52px] px-7 text-[15px]",
        icon: "h-10 w-10 p-0"
      }
    },
    defaultVariants: { variant: "primary", size: "md" }
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };