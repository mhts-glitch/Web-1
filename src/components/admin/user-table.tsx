"use client";

import { useMemo, useState, useTransition } from "react";
import { Ban, Loader2, MessageCircle, Search, ShieldCheck, Undo2 } from "lucide-react";
import { toast } from "sonner";
import type { AdminUserRow } from "@/lib/repository/users";
import { blockUserAction, setRoleAction } from "@/app/admin/users/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCountry } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Filter = "all" | "customers" | "team" | "blocked" | "subscribers";

export function UserTable({ users, currentUserId, canManage }: { users: AdminUserRow[]; currentUserId: string; canManage: boolean }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, start] = useTransition();

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return users.filter((user) => {
      if (filter === "customers" && user.role !== "customer") return false;
      if (filter === "team" && user.role === "customer") return false;
      if (filter === "blocked" && !user.blocked) return false;
      if (filter === "subscribers" && !user.whatsappOptIn) return false;
      if (!term) return true;
      return `${user.email} ${user.fullName} ${user.phone ?? ""}`.toLowerCase().includes(term);
    });
  }, [users, query, filter]);

  function run(id: string, task: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    setPendingId(id);
    start(async () => {
      const result = await task();
      setPendingId(null);
      if (result.ok) toast.success(success);
      else toast.error(result.error ?? "Update failed");
    });
  }

  const counts = {
    all: users.length,
    customers: users.filter((user) => user.role === "customer").length,
    team: users.filter((user) => user.role !== "customer").length,
    blocked: users.filter((user) => user.blocked).length,
    subscribers: users.filter((user) => user.whatsappOptIn).length
  };

  return (
    <div className="surface overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-white/8 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ivory/35" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, email or phone"
            className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] pl-9 pr-3 text-[13px] text-ivory placeholder:text-ivory/30 focus:border-champagne/50 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {(Object.keys(counts) as Filter[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={cn("rounded-full px-3 py-1.5 text-[11.5px] capitalize", filter === key ? "bg-ivory text-ink" : "text-ivory/50 hover:bg-white/[0.05] hover:text-ivory")}
            >
              {key} · {counts[key]}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-white/8 text-[10px] uppercase tracking-[0.14em] text-ivory/30">
              <th className="px-4 py-3 font-normal">Customer</th>
              <th className="px-4 py-3 font-normal">Contact</th>
              <th className="px-4 py-3 font-normal">Joined</th>
              <th className="px-4 py-3 font-normal">Orders</th>
              <th className="px-4 py-3 font-normal">Role</th>
              <th className="px-4 py-3 font-normal">Status</th>
              <th className="px-4 py-3 text-right font-normal">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rows.map((user) => {
              const country = user.countryCode ? getCountry(user.countryCode) : null;
              const busy = pendingId === user.id;
              const self = user.id === currentUserId;
              return (
                <tr key={user.id} className={cn(user.blocked && "bg-red-500/[0.04]")}>
                  <td className="px-4 py-3">
                    <p className="text-ivory/90">{user.fullName}</p>
                    <p className="text-[11px] text-ivory/40">
                      {user.email} {user.confirmed ? null : <span className="text-amber-300/80">· unconfirmed</span>}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-ivory/55">
                    {user.phone ? (
                      <a href={`https://wa.me/${user.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-emerald-300">
                        <MessageCircle className="size-3.5" /> {user.phone}
                      </a>
                    ) : (
                      "—"
                    )}
                    <p className="text-[11px] text-ivory/35">
                      {country ? `${country.flag} ${country.name}` : ""} {user.whatsappOptIn ? "· updates on" : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-ivory/45">
                    {new Date(user.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                    <p className="text-[11px] text-ivory/30">via {user.provider}</p>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-ivory/60">{user.orders}</td>
                  <td className="px-4 py-3">
                    {canManage && !self ? (
                      <select
                        value={user.role}
                        disabled={busy}
                        onChange={(event) => {
                          const role = event.target.value as AdminUserRow["role"];
                          if (role !== "customer" && !window.confirm(`Give ${user.email} ${role} access to the admin console?`)) return;
                          run(user.id, () => setRoleAction({ userId: user.id, role }), `Role updated to ${role}`);
                        }}
                        className="rounded-lg border border-white/12 bg-graphite px-2 py-1.5 text-[12px] text-ivory"
                      >
                        <option value="customer">Customer</option>
                        <option value="staff">Staff</option>
                        <option value="admin">Admin</option>
                      </select>
                    ) : (
                      <Badge variant={user.role === "admin" ? "gold" : user.role === "staff" ? "default" : "muted"}>
                        {user.role === "admin" ? <ShieldCheck className="size-3" /> : null}
                        {user.role}
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {user.blocked ? (
                      <Badge variant="danger" title={user.blockedReason ?? undefined}>Blocked</Badge>
                    ) : (
                      <Badge variant="success">Active</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canManage && !self ? (
                      user.blocked ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => run(user.id, () => blockUserAction({ userId: user.id, blocked: false }), "Account unblocked")}
                        >
                          {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Undo2 className="size-3.5" />} Unblock
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-300 hover:text-red-200"
                          disabled={busy}
                          onClick={() => {
                            const reason = window.prompt(`Block ${user.email}? They will be signed out and cannot sign in again.\n\nReason (optional):`);
                            if (reason === null) return;
                            run(user.id, () => blockUserAction({ userId: user.id, blocked: true, reason }), "Account blocked");
                          }}
                        >
                          {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Ban className="size-3.5" />} Block
                        </Button>
                      )
                    ) : (
                      <span className="text-[11px] text-ivory/25">{self ? "You" : "—"}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 ? <p className="p-6 text-center text-[12.5px] text-ivory/35">No accounts match.</p> : null}
      </div>
    </div>
  );
}
