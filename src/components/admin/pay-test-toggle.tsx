"use client";

import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setPayTestModeAction } from "@/app/admin/payments/actions";

export function PayTestToggle({ on }: { on: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant={on ? "outline" : "gold"}
      disabled={pending}
      onClick={() =>
        start(async () => {
          await setPayTestModeAction(!on);
          toast.success(on ? "Test mode is off. You see the site like a normal buyer." : "Test mode is on for this browser for 12 hours.");
        })
      }
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : null}
      {on ? "Turn test mode off" : "Turn test mode on (this browser)"}
    </Button>
  );
}
