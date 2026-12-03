"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { authCallbackUrl, rememberNext } from "@/lib/auth-redirect";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function SecurityPanel({ email }: { email: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function updatePassword(event: React.FormEvent) {
    event.preventDefault();
    if (password !== confirm) {
      toast.error("Passwords do not match.");
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      toast.error("Authentication is not configured on this deployment.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setPassword("");
    setConfirm("");
    toast.success("Password updated.");
  }

  async function resetByEmail() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    rememberNext("/account/security", window.location.protocol === "https:");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: authCallbackUrl(window.location.origin)
    });
    if (error) toast.error(error.message);
    else toast.success("Reset link sent to your email.");
  }

  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <form onSubmit={updatePassword} className="surface p-6">
        <h3 className="text-[14px] font-medium text-ivory">Change password</h3>
        <p className="mt-1 text-[12px] text-ivory/40">Signed in as {email}</p>
        <div className="mt-4 space-y-3">
          <div>
            <Label htmlFor="new-password">New password</Label>
            <Input id="new-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2" minLength={8} required />
          </div>
          <div>
            <Label htmlFor="confirm-password">Confirm password</Label>
            <Input id="confirm-password" type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} className="mt-2" minLength={8} required />
          </div>
        </div>
        <Button type="submit" variant="primary" className="mt-4 w-full" disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : null} Update password
        </Button>
        <button type="button" onClick={resetByEmail} className="mt-3 w-full text-[11.5px] text-champagne/80 hover:text-champagne">
          Or send a reset link by email
        </button>
      </form>

      <div className="surface p-6">
        <h3 className="text-[14px] font-medium text-ivory">Communication</h3>
        <div className="mt-4 space-y-3">
          {[
            { label: "Order updates on WhatsApp", defaultChecked: true },
            { label: "Price-drop alerts", defaultChecked: true },
            { label: "New arrivals newsletter", defaultChecked: false }
          ].map((item) => (
            <label key={item.label} className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.02] px-4 py-3 text-[12.5px] text-ivory/70">
              {item.label}
              <input type="checkbox" defaultChecked={item.defaultChecked} className="size-4 accent-champagne" />
            </label>
          ))}
        </div>
        <p className="mt-4 text-[10.5px] leading-relaxed text-ivory/30">
          To delete your account and associated data, email Mahanditechsuppliers@gmail.com from your registered address.
        </p>
      </div>
    </div>
  );
}