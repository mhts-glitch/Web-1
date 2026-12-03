import { requireAdmin } from "@/lib/auth";
import { cloudApiConfig, listBroadcasts } from "@/lib/broadcast";
import { listWhatsappSubscribers } from "@/lib/repository/users";
import { getAiProvider } from "@/lib/ai/provider";
import { BroadcastComposer } from "@/components/admin/broadcast-composer";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function AdminBroadcastsPage({
  searchParams
}: {
  searchParams: Promise<{ kind?: string; title?: string; facts?: string }>;
}) {
  const me = await requireAdmin();
  const params = await searchParams;
  const [subscribers, history] = await Promise.all([listWhatsappSubscribers(), listBroadcasts()]);
  const cloud = Boolean(cloudApiConfig());

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[17px] font-medium text-ivory">WhatsApp updates</h2>
        <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-ivory/40">
          Tell subscribed customers about new devices, restocks, discounts and festive offers. Only people who ticked “Send me
          updates on WhatsApp” (at sign-up or in their account) receive them.
        </p>
      </div>

      {!cloud ? (
        <div className="rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-4 text-[12.5px] leading-relaxed text-amber-100/80">
          <strong className="text-amber-100">Automatic sending is off.</strong> Messages are prepared as one-tap WhatsApp links
          you send from the business phone. To send automatically, connect the WhatsApp Business Cloud API — set{" "}
          <code className="font-mono">WHATSAPP_ACCESS_TOKEN</code>, <code className="font-mono">WHATSAPP_PHONE_NUMBER_ID</code> and an approved
          template name in <code className="font-mono">WHATSAPP_TEMPLATE_NAME</code> (see docs/admin-and-chatbot.md).
        </div>
      ) : null}

      {me.role === "admin" ? (
        <BroadcastComposer
          audience={subscribers.length}
          cloudApi={cloud}
          aiEnabled={Boolean(getAiProvider())}
          initial={{ kind: params.kind, title: params.title, facts: params.facts }}
        />
      ) : (
        <p className="text-[12.5px] text-ivory/45">Only administrators can send updates.</p>
      )}

      <div className="surface overflow-x-auto">
        <h3 className="px-5 pt-5 text-[13.5px] font-medium text-ivory">History</h3>
        <table className="mt-3 w-full min-w-[640px] text-left text-[12px]">
          <thead>
            <tr className="border-b border-white/8 text-[10px] uppercase tracking-[0.14em] text-ivory/30">
              <th className="px-5 py-2.5 font-normal">Date</th>
              <th className="px-5 py-2.5 font-normal">Update</th>
              <th className="px-5 py-2.5 font-normal">Channel</th>
              <th className="px-5 py-2.5 font-normal">Reach</th>
              <th className="px-5 py-2.5 font-normal">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {history.map((row) => (
              <tr key={row.id}>
                <td className="px-5 py-2.5 text-ivory/45">{new Date(row.created_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}</td>
                <td className="max-w-[320px] px-5 py-2.5">
                  <p className="truncate text-ivory/85">{row.title}</p>
                  <p className="truncate text-[11px] text-ivory/35">{row.message}</p>
                </td>
                <td className="px-5 py-2.5 text-ivory/50">{row.channel === "cloud-api" ? "Automatic" : "Manual links"}</td>
                <td className="px-5 py-2.5 tabular-nums text-ivory/60">
                  {row.channel === "cloud-api" ? `${row.sent_count}/${row.audience_count}` : row.audience_count}
                </td>
                <td className="px-5 py-2.5">
                  <Badge variant={row.status === "sent" ? "success" : row.status === "failed" ? "danger" : row.status === "partial" ? "warning" : "muted"}>
                    {row.status === "draft" ? "prepared" : row.status}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {history.length === 0 ? <p className="p-5 text-[12px] text-ivory/35">No updates sent yet.</p> : null}
      </div>
    </div>
  );
}
