"use client";

import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export const Accordion = AccordionPrimitive.Root;

export function AccordionItem({
  value,
  trigger,
  children,
  className
}: {
  value: string;
  trigger: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <AccordionPrimitive.Item value={value} className={cn("border-b border-white/10", className)}>
      <AccordionPrimitive.Header>
        <AccordionPrimitive.Trigger className="group flex w-full items-center justify-between gap-4 py-5 text-left text-[15px] font-medium text-ivory/90 transition-colors hover:text-ivory">
          {trigger}
          <Plus className="size-4 shrink-0 text-champagne transition-transform duration-300 group-data-[state=open]:rotate-45" />
        </AccordionPrimitive.Trigger>
      </AccordionPrimitive.Header>
      <AccordionPrimitive.Content className="overflow-hidden text-[14px] leading-relaxed text-ivory/55 data-[state=closed]:animate-none">
        <div className="pb-6 pr-8">{children}</div>
      </AccordionPrimitive.Content>
    </AccordionPrimitive.Item>
  );
}