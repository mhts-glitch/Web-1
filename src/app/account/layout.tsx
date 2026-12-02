import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { AccountNav } from "@/components/account/account-nav";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/account");

  return (
    <div className="pt-[68px]">
      <div className="container-luxury py-10">
        <div className="flex flex-col gap-2 border-b border-white/8 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Client account</p>
            <h1 className="display mt-3 text-[clamp(1.9rem,4vw,2.8rem)]">{user.fullName}</h1>
            <p className="mt-1 text-[13px] text-ivory/40">{user.email}</p>
          </div>
          {user.role === "admin" || user.role === "staff" ? (
            <Link
              href="/admin"
              className="inline-flex w-fit items-center gap-1.5 rounded-full border border-champagne/35 bg-champagne/10 px-3.5 py-1.5 text-[11.5px] text-champagne-light"
            >
              Open command centre
            </Link>
          ) : null}
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[200px_1fr]">
          <AccountNav />
          <div>{children}</div>
        </div>
      </div>
    </div>
  );
}