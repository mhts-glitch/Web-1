import { requireUser } from "@/lib/auth";
import { SecurityPanel } from "@/components/account/security-panel";

export default async function SecurityPage() {
  const user = await requireUser("/account/security");
  return (
    <div>
      <h2 className="text-[17px] font-medium text-ivory">Security & preferences</h2>
      <p className="mt-1 text-[13px] text-ivory/40">Manage your password and communication preferences.</p>
      <SecurityPanel email={user.email} />
    </div>
  );
}