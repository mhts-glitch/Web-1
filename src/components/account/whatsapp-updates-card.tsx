"use client";

import { useState, useTransition } from "react";
import { BellRing, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveWhatsappPreferences } from "@/app/account/actions";
import { COUNTRIES } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function WhatsappUpdatesCard({
  phone,
  countryCode,
  optIn
}: {
  phone: string | null;
  countryCode: string | null;
  optIn: boolean;
}) {
  const [country, setCountry] = useState(countryCode ?? "KE");
  const [number, setNumber] = useState(phone ?? "");
  const [subscribed, setSubscribed] = useState(optIn);
  const [pending, start] = useTransition();
  const dial = COUNTRIES.find((entry) => entry.code === country)?.dialCode ?? "+";

  function normalise(value: string) {
    const raw = value.trim();
    if (raw.startsWith("+")) return `+${raw.replace(/\D/g, "")}`;
    const prefix = dial.replace(/\D/g, "");
    return `+${prefix}${raw.replace(/\D/g, "").replace(/^0+/, "")}`;
  }

  function save(nextOptIn: boolean) {
    start(async () => {
      const result = await saveWhatsappPreferences({ phone: normalise(number), countryCode: country, optIn: nextOptIn });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setSubscribed(nextOptIn);
      toast.success(nextOptIn ? "You're subscribed to WhatsApp updates." : "WhatsApp updates switched off.");
    });
  }

  return (
    <div id="whatsapp" className="surface relative scroll-mt-32 overflow-hidden p-6">
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-emerald-400/10 blur-3xl" />
      <div className="relative flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
          <BellRing className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-medium text-ivory">WhatsApp updates {subscribed ? <Check className="ml-1 inline size-4 text-emerald-300" /> : null}</h2>
          <p className="mt-1 text-[12.5px] text-ivory/45">
            First to know about new devices, restocks, festive sales and discount codes. Reply STOP any time.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-[160px_1fr]">
            <div>
              <Label htmlFor="wa-country">Country</Label>
              <select
                id="wa-country"
                value={country}
                onChange={(event) => setCountry(event.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-white/12 bg-graphite px-3 text-[13px] text-ivory"
              >
                {COUNTRIES.map((entry) => (
                  <option key={entry.code} value={entry.code}>
                    {entry.flag} {entry.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="wa-phone">WhatsApp number</Label>
              <Input id="wa-phone" type="tel" className="mt-2" value={number} placeholder={`${dial} 712 345 678`} onChange={(event) => setNumber(event.target.value)} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" variant="whatsapp" size="sm" disabled={pending || !number.trim()} onClick={() => save(true)}>
              {pending ? <Loader2 className="size-3.5 animate-spin" /> : null}
              {subscribed ? "Update number" : "Subscribe to updates"}
            </Button>
            {subscribed ? (
              <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => save(false)}>
                Unsubscribe
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
