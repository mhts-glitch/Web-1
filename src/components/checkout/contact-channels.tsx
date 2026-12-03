import { Mail, MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { COMPANY } from "@/lib/constants";
import { emailUrl } from "@/lib/whatsapp";

/**
 * The three verified ways to reach the team, each pre-filled with the same
 * message so the customer never has to retype a reference. Used at the end of
 * every flow — order, trade-in, installment, product enquiry.
 */
export function ContactChannels({
  message,
  subject,
  label = "Send on WhatsApp",
  className
}: {
  message: string;
  subject: string;
  label?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button asChild size="lg" variant="whatsapp" className="flex-1">
          <a
            href={`${COMPANY.whatsappBase}?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle className="size-4" /> {label}
          </a>
        </Button>
        <Button asChild size="lg" variant="outline" className="flex-1">
          <a href={COMPANY.callUrl}>
            <Phone className="size-4" /> {COMPANY.phoneDisplay}
          </a>
        </Button>
      </div>
      <div className="mt-3 flex flex-col gap-2 text-[11.5px] sm:flex-row sm:items-center sm:justify-between">
        <a
          href={emailUrl(subject, message)}
          className="inline-flex items-center gap-1.5 text-ivory/40 transition-colors hover:text-champagne"
        >
          <Mail className="size-3.5" /> Email this summary to {COMPANY.email}
        </a>
        <span className="text-ivory/25">Pre-filled — just tap send.</span>
      </div>
    </div>
  );
}
