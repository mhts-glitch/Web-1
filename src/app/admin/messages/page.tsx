import { listMessages, listThreads } from "@/lib/repository/engagement";
import { AdminInbox } from "@/components/admin/admin-inbox";

export default async function AdminMessagesPage() {
  const threads = await listThreads();
  const first = threads[0];
  const messages = first ? await listMessages(first.id) : [];

  return (
    <div>
      <h2 className="text-[17px] font-medium text-ivory">Support inbox</h2>
      <p className="mt-1 text-[12.5px] text-ivory/40">
        Client conversations from the account message centre. Realtime updates arrive as they are sent.
      </p>
      <AdminInbox initialThreads={threads} initialThreadId={first?.id ?? null} initialMessages={messages} />
    </div>
  );
}