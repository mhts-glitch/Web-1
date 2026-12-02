import { requireUser } from "@/lib/auth";
import { MessageCenter } from "@/components/chat/message-center";

export default async function AccountMessagesPage() {
  const user = await requireUser("/account/messages");
  return (
    <div>
      <h2 className="text-[17px] font-medium text-ivory">Messages</h2>
      <p className="mt-1 text-[13px] text-ivory/40">
        A direct line to our team. Replies arrive here and by WhatsApp where appropriate.
      </p>
      <MessageCenter user={user} />
    </div>
  );
}