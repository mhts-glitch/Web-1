"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleDashed, Loader2, Play } from "lucide-react";
import { toast } from "sonner";
import { applyMigrationAction } from "@/app/admin/database/actions";
import type { MigrationStatus } from "@/lib/migrations";
import { Button } from "@/components/ui/button";

export function MigrationRunner({ migrations, canRun }: { migrations: MigrationStatus[]; canRun: boolean }) {
  const router = useRouter();
  const [running, setRunning] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function run(name: string, reapply: boolean) {
    const question = reapply
      ? `Re-run ${name}? Migrations are written to be safe to repeat, but seed data in it will be refreshed.`
      : `Apply ${name} to the production database now?`;
    if (!window.confirm(question)) return;
    setRunning(name);
    startTransition(async () => {
      const result = await applyMigrationAction(name);
      setRunning(null);
      if (!result.ok) {
        toast.error(`${name}: ${result.error}`);
        return;
      }
      toast.success(`${name} applied in ${(result.ms / 1000).toFixed(1)}s`);
      router.refresh();
    });
  }

  return (
    <ul className="divide-y divide-white/6">
      {migrations.map((migration) => (
        <li key={migration.name} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {migration.applied ? <CheckCircle2 className="size-4 shrink-0 text-emerald-300" /> : <CircleDashed className="size-4 shrink-0 text-amber-300" />}
            <div className="min-w-0">
              <p className="truncate font-mono text-[12.5px] text-ivory/85">{migration.name}</p>
              <p className="text-[11px] text-ivory/35">
                {migration.applied
                  ? migration.appliedAt
                    ? `Applied ${new Date(migration.appliedAt).toLocaleString("en-GB")}`
                    : "Already in the database (applied before the ledger)"
                  : "Not applied yet"}
              </p>
            </div>
          </div>
          {canRun ? (
            <Button
              type="button"
              size="sm"
              variant={migration.applied ? "ghost" : "primary"}
              disabled={running !== null}
              onClick={() => run(migration.name, migration.applied)}
            >
              {running === migration.name ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
              {migration.applied ? "Re-run" : "Apply"}
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
