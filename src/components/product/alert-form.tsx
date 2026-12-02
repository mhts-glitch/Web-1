"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { track } from "@/lib/analytics-client";

export function AlertForm({ productId, productName }: { productId: string; productName: string }) {
  const [phone, setPhone] = useState("");
  const [type, setType] = useState<"price-drop" | "back-in-stock">("back-in-stock");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, phone, alertType: type })
      });
      if (!response.ok) throw new Error("failed");
      setDone(true);
      track({ name: "alert_created", productSlug: productId });
      toast.success(`Alert set for ${productName}. We'll message you on WhatsApp.`);
    } catch {
      toast.error("Could not save that alert. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.06] px-4 py-3 text-[12.5px] text-emerald-200">
        Alert active — we will contact you the moment {productName} is available.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-white/10 bg-white/[0.025] p-4">
      <p className="flex items-center gap-2 text-[12px] text-ivory/60">
        <Bell className="size-3.5 text-champagne" /> Notify me about {productName}
      </p>
      <div className="mt-3 flex gap-2">
        <select
          value={type}
          onChange={(event) => setType(event.target.value as "price-drop" | "back-in-stock")}
          aria-label="Alert type"
          className="rounded-xl border border-white/10 bg-graphite px-2 text-[12px] text-ivory/70 focus:outline-none"
        >
          <option value="back-in-stock">Back in stock</option>
          <option value="price-drop">Price drop</option>
        </select>
        <Input
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="WhatsApp number"
          aria-label="WhatsApp number"
          className="h-10 flex-1 text-[13px]"
          required
        />
        <Button type="submit" size="sm" variant="outline" disabled={busy}>
          {busy ? "Saving" : "Notify"}
        </Button>
      </div>
    </form>
  );
}