"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";

export function SettingsForm({ initialMarkupBps }: { initialMarkupBps: number }) {
  const [markup, setMarkup] = useState((initialMarkupBps / 100).toFixed(2));

  return (
    <div className="surface p-5">
      <h3 className="text-[13.5px] font-medium text-ivory">Margin guardrail</h3>
      <p className="mt-1 text-[11.5px] leading-relaxed text-ivory/40">
        Applied on top of the market rate. Keep it small — a transparent conversion builds more trust than a hidden spread. Set
        <code className="mx-1 rounded bg-white/10 px-1 font-mono text-[10.5px]">CURRENCY_MARKUP_BPS</code>
        in Vercel to persist the change.
      </p>
      <div className="mt-4 flex items-end gap-3">
        <div>
          <Label htmlFor="markup">Percentage</Label>
          <input
            id="markup"
            value={markup}
            onChange={(event) => setMarkup(event.target.value)}
            inputMode="decimal"
            className="mt-2 h-10 w-28 rounded-xl border border-white/12 bg-white/[0.03] px-3 text-[13px] text-ivory focus:border-champagne/50 focus:outline-none"
          />
        </div>
        <Button
          variant="outline"
          onClick={() => {
            const basisPoints = Math.round(Number(markup) * 100);
            if (!Number.isFinite(basisPoints) || basisPoints < 0 || basisPoints > 3000) {
              toast.error("Enter a value between 0 and 30%.");
              return;
            }
            void navigator.clipboard?.writeText(String(basisPoints));
            toast.success(`CURRENCY_MARKUP_BPS=${basisPoints} copied`);
          }}
        >
          Copy env value
        </Button>
      </div>
    </div>
  );
}