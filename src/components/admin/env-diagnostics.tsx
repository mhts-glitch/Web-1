"use client";

import { Badge } from "@/components/ui/badge";

type Row = { label: string; value: string; ok: boolean; hint?: string };

export function EnvDiagnostics({
  urlSource,
  publicKeySource,
  adminKeySource,
  supabaseLive,
  aiProvider,
  fxSource,
  rateLimit
}: {
  urlSource: string;
  publicKeySource: string;
  adminKeySource: string;
  supabaseLive: boolean;
  aiProvider: string | null;
  fxSource: string;
  rateLimit: string;
}) {
  const rows: Row[] = [
    {
      label: "Supabase URL",
      value: urlSource,
      ok: urlSource !== "missing",
      hint: urlSource === "missing" ? "Add NEXT_PUBLIC_SUPABASE_URL (or connect the Vercel integration)" : undefined
    },
    {
      label: "Public key",
      value: publicKeySource,
      ok: publicKeySource !== "missing",
      hint: publicKeySource === "missing" ? "Publishable/anon key is required for sign-in" : undefined
    },
    {
      label: "Admin key",
      value: adminKeySource,
      ok: adminKeySource !== "missing",
      hint: adminKeySource === "missing" ? "Service role key needed for the admin console and persistence" : undefined
    },
    { label: "Database writes", value: supabaseLive ? "enabled" : "local memory only", ok: supabaseLive },
    {
      label: "AI provider",
      value: aiProvider ?? "not configured",
      ok: Boolean(aiProvider),
      hint: aiProvider ? undefined : "Concierge falls back to WhatsApp handoff"
    },
    { label: "FX source", value: fxSource, ok: true },
    { label: "Rate limiting", value: rateLimit, ok: true }
  ];

  return (
    <div className="surface p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-[13.5px] font-medium text-ivory">Runtime configuration</h3>
        <Badge variant={rows.every((row) => row.ok) ? "success" : "warning"}>
          {rows.filter((row) => row.ok).length}/{rows.length} ready
        </Badge>
      </div>
      <p className="mt-1 text-[11.5px] text-ivory/40">
        Where each value was resolved from. No secrets are shown — only variable names.
      </p>
      <ul className="mt-4 divide-y divide-white/5">
        {rows.map((row) => (
          <li key={row.label} className="flex items-start justify-between gap-4 py-2.5">
            <div>
              <p className="text-[12px] text-ivory/75">{row.label}</p>
              {row.hint ? <p className="mt-0.5 text-[10.5px] text-amber-200/60">{row.hint}</p> : null}
            </div>
            <span
              className={`shrink-0 font-mono text-[10.5px] ${row.ok ? "text-emerald-300/80" : "text-amber-300/80"}`}
            >
              {row.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
