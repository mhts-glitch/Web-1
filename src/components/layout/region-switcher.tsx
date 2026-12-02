"use client";

import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, Globe2 } from "lucide-react";
import { REGION_OPTIONS, useRegion } from "@/store/region";
import { CURRENCY_META } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function RegionSwitcher({ compact = false }: { compact?: boolean }) {
  const { country, currency, setCountry } = useRegion();

  return (
    <Select.Root value={country.code} onValueChange={(value) => setCountry(value)}>
      <Select.Trigger
        aria-label="Change delivery country and currency"
        className={cn(
          "group inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.03] px-3 py-2 text-[12px] text-ivory/80 transition-colors hover:border-champagne/40 hover:text-ivory",
          compact && "border-transparent bg-transparent px-2"
        )}
      >
        <Globe2 className="size-3.5 text-champagne" />
        <span className="flex items-center gap-1.5">
          <span aria-hidden>{country.flag}</span>
          <span className="font-medium">{currency}</span>
          {!compact ? <span className="hidden text-ivory/45 sm:inline">· {country.name}</span> : null}
        </span>
        <ChevronDown className="size-3 text-ivory/40 transition-transform group-data-[state=open]:rotate-180" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={8}
          className="z-[80] max-h-[340px] overflow-hidden rounded-2xl border border-white/12 bg-graphite/98 p-2 shadow-luxury backdrop-blur-2xl"
        >
          <Select.Viewport>
            {REGION_OPTIONS.map((option) => (
              <Select.Item
                key={option.code}
                value={option.code}
                className="relative flex cursor-pointer select-none items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] text-ivory/75 outline-none data-[highlighted]:bg-white/[0.07] data-[highlighted]:text-ivory"
              >
                <span aria-hidden className="text-base">
                  {option.flag}
                </span>
                <span className="flex-1">{option.name}</span>
                <span className="text-[11px] uppercase tracking-wider text-ivory/40">{option.currency}</span>
                <Select.ItemIndicator>
                  <Check className="size-3.5 text-champagne" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

export function CurrencyNote() {
  const { currency, rateSource, disclaimer, country } = useRegion();
  return (
    <p className="text-[11.5px] leading-relaxed text-ivory/40">
      Prices shown in {CURRENCY_META[currency].label} for {country.name}. {disclaimer}{" "}
      {rateSource === "live" ? <span className="text-emerald-300/80">Live rate</span> : null}
    </p>
  );
}