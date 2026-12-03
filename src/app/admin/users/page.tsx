import { requireAdmin } from "@/lib/auth";
import { listUsersForAdmin } from "@/lib/repository/users";
import { UserTable } from "@/components/admin/user-table";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const me = await requireAdmin();
  let error: string | null = null;
  const users = await listUsersForAdmin().catch((reason: unknown) => {
    error = reason instanceof Error ? reason.message : "Could not load accounts";
    return [];
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[17px] font-medium text-ivory">Customers & team</h2>
        <p className="mt-1 text-[12.5px] text-ivory/40">
          Every registered account. Blocking signs the person out everywhere and stops them signing in again.
          {me.role !== "admin" ? " Only administrators can change roles or block accounts." : ""}
        </p>
      </div>
      {error ? (
        <div role="alert" className="rounded-2xl border border-red-400/25 bg-red-400/[0.06] p-4 text-[12.5px] text-red-100/80">
          {error}
        </div>
      ) : null}
      <UserTable users={users} currentUserId={me.id} canManage={me.role === "admin"} />
    </div>
  );
}
