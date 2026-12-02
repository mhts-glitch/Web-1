import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { AdminNav } from "@/components/admin/admin-nav";
import { Badge } from "@/components/ui/badge";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "Command centre", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const admin = getSupabaseAdminClient();
  const liveMode = Boolean(admin);

  return (
    <div className="min-h-screen pt-[68px]">
      <div className="border-b border-white/8 bg-graphite">
        <div className="container-luxury flex flex-wrap items-center justify-between gap-3 py-5">
          <div>
            <div className="flex items-center gap-2.5">
              <p className="eyebrow">Command centre</p>
              <Badge variant={liveMode ? "success" : "warning"}>{liveMode ? "Supabase" : "Local mode"}</Badge>
            </div>
            <h1 className="mt-2 text-[19px] font-medium text-ivory">{user.fullName}</h1>
            <p className="text-[11.5px] uppercase tracking-[0.16em] text-ivory/35">{user.role}</p>
          </div>
          <Link href="/" className="text-[12px] text-ivory/40 hover:text-ivory">
            ← Back to storefront
          </Link>
        </div>
      </div>

      <div className="container-luxury grid gap-8 py-8 lg:grid-cols-[216px_1fr]">
        <AdminNav />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}