import { requireAdmin } from "@/lib/auth";
import { getMigrationStatus } from "@/lib/migrations";
import { MigrationRunner } from "@/components/admin/migration-runner";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function AdminDatabasePage() {
  const me = await requireAdmin();
  const status = await getMigrationStatus();
  const pending = status.migrations.filter((migration) => !migration.applied).length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[17px] font-medium text-ivory">Database</h2>
        <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-ivory/40">
          Schema updates that ship with the code. After a deploy adds a new migration, apply it here once — no SQL editor needed. Each
          one runs in a transaction, so a failure changes nothing.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Badge variant={status.connected ? "success" : "danger"}>{status.connected ? "Connected" : "Not connected"}</Badge>
        <Badge variant={pending ? "warning" : "success"}>{pending ? `${pending} pending` : "Up to date"}</Badge>
      </div>
      {status.error ? (
        <div role="alert" className="rounded-2xl border border-red-400/25 bg-red-400/[0.06] p-4 text-[12.5px] text-red-100/80">
          {status.error}. Alternatively paste the file’s contents into Supabase → SQL Editor and run it.
        </div>
      ) : null}
      <div className="surface">
        <MigrationRunner migrations={status.migrations} canRun={status.connected && me.role === "admin"} />
      </div>
    </div>
  );
}
