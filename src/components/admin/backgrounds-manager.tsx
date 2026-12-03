"use client";

import { useState, useTransition } from "react";
import { CalendarClock, ExternalLink, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { saveBackgroundsAction } from "@/app/admin/promotions/actions";
import {
  MAX_BACKGROUND_SLOTS,
  SEASONAL_EFFECTS,
  SEASONAL_LABELS,
  isSlotLive,
  type BackgroundConfig,
  type BackgroundSlot,
  type SeasonalEffect
} from "@/lib/backgrounds";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const field = "mt-2 h-10 w-full rounded-xl border border-white/12 bg-white/[0.03] px-3 text-[13px] text-ivory";

function toLocalInput(iso: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const LAYERS: { key: keyof Omit<BackgroundConfig, "schedule">; title: string; copy: string }[] = [
  { key: "aurora", title: "Aurora silk", copy: "Slow champagne glows and ribbons of light behind every page." },
  { key: "spotlight", title: "Cursor spotlight", copy: "A warm torch that follows the mouse and reveals a fine gold grid (desktop)." },
  { key: "grain", title: "Grain & vignette", copy: "Film grain with softly breathing dark edges." },
  { key: "parallax", title: "Parallax depth", copy: "Faint rings, flares and circuit lines that move at different speeds as you scroll." },
  { key: "lightSweep", title: "Light sweep", copy: "A beam of light crosses each section as it scrolls into view." },
  { key: "heroLiquid", title: "Liquid gold hero", copy: "Molten gold under the home headline that ripples when touched." },
  { key: "constellation", title: "Phone constellation", copy: "Stars that form an iPhone, then a Galaxy, behind the brand section." },
  { key: "festiveSnow", title: "Snow during festive sales", copy: "Gold snow whenever an offer with the Festive theme is live." },
  { key: "circuitPages", title: "Circuit traces on tech pages", copy: "Pulsing gold circuit lines behind Trade-in and Compare." }
];

/** Admin card: switch each background layer and schedule seasonal effects. */
export function BackgroundsManager({ initial, canManage }: { initial: BackgroundConfig; canManage: boolean }) {
  const [config, setConfig] = useState(initial);
  const [pending, startTransition] = useTransition();
  const now = new Date();

  function save(next: BackgroundConfig) {
    startTransition(async () => {
      const response = await saveBackgroundsAction(next);
      if (!response.ok) {
        toast.error(response.error);
        return;
      }
      setConfig(response.backgrounds);
      toast.success("Background settings saved — live within a minute");
    });
  }

  function updateSlot(id: string, patch: Partial<BackgroundSlot>) {
    setConfig((current) => ({ ...current, schedule: current.schedule.map((slot) => (slot.id === id ? { ...slot, ...patch } : slot)) }));
  }

  function addSlot() {
    const start = new Date();
    start.setMinutes(0, 0, 0);
    const end = new Date(start.getTime() + 3 * 86_400_000);
    setConfig((current) => ({
      ...current,
      schedule: [
        ...current.schedule,
        { id: crypto.randomUUID(), effect: "fireworks", label: "", startsAt: start.toISOString(), endsAt: end.toISOString() }
      ]
    }));
  }

  return (
    <div className="surface p-5 sm:p-6">
      <div>
        <h3 className="text-[14px] font-medium text-ivory">Background & effects</h3>
        <p className="mt-1 max-w-2xl text-[12px] text-ivory/40">
          Choose which animations run behind the site, and schedule seasonal effects that start and stop on their own. Only one
          seasonal effect shows at a time: a scheduled one wins, then festive-sale snow, then circuit traces on the tech pages.
          Visitors who turn motion off on their device always get a still background.
        </p>
      </div>

      <div className="mt-5 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {LAYERS.map((layer) => {
          const on = config[layer.key];
          return (
            <button
              key={layer.key}
              type="button"
              role="switch"
              aria-checked={on}
              disabled={!canManage}
              onClick={() => setConfig({ ...config, [layer.key]: !on })}
              className={cn(
                "flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors disabled:cursor-not-allowed",
                on ? "border-champagne/35 bg-champagne/[0.06]" : "border-white/8 bg-white/[0.02] hover:border-white/15"
              )}
            >
              <span className={cn("mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors", on ? "bg-champagne" : "bg-white/15")}>
                <span className={cn("size-4 rounded-full bg-ink transition-transform", on ? "translate-x-4" : "translate-x-0")} />
              </span>
              <span>
                <span className="block text-[13px] font-medium text-ivory">{layer.title}</span>
                <span className="mt-0.5 block text-[11.5px] leading-snug text-ivory/45">{layer.copy}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <h4 className="flex items-center gap-2 text-[13px] font-medium text-ivory">
          <CalendarClock className="size-4 text-champagne" /> Seasonal schedule
        </h4>
        <div className="flex flex-wrap gap-2 text-[11.5px] text-ivory/45">
          Preview:
          {SEASONAL_EFFECTS.map((effect) => (
            <a key={effect} href={`/?bg=${effect}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-champagne hover:text-champagne-light">
              {SEASONAL_LABELS[effect]} <ExternalLink className="size-3" />
            </a>
          ))}
        </div>
      </div>

      <div className="mt-3 space-y-2.5">
        {config.schedule.length === 0 ? <p className="text-[12px] text-ivory/40">No scheduled effects.</p> : null}
        {config.schedule.map((slot) => {
          const live = isSlotLive(slot, now);
          const ended = Date.parse(slot.endsAt) <= now.getTime();
          return (
            <div key={slot.id} className="grid gap-3 rounded-2xl border border-white/8 bg-white/[0.02] p-3.5 sm:grid-cols-[1fr_1.2fr_1fr_1fr_auto] sm:items-end">
              <div>
                <Label htmlFor={`fx-${slot.id}`}>Effect</Label>
                <select
                  id={`fx-${slot.id}`}
                  disabled={!canManage}
                  className={field}
                  value={slot.effect}
                  onChange={(event) => updateSlot(slot.id, { effect: event.target.value as SeasonalEffect })}
                >
                  {SEASONAL_EFFECTS.map((effect) => (
                    <option key={effect} value={effect}>
                      {SEASONAL_LABELS[effect]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor={`fl-${slot.id}`}>Name</Label>
                <input
                  id={`fl-${slot.id}`}
                  disabled={!canManage}
                  className={field}
                  placeholder="e.g. New Year"
                  value={slot.label}
                  onChange={(event) => updateSlot(slot.id, { label: event.target.value })}
                />
              </div>
              <div>
                <Label htmlFor={`fs-${slot.id}`}>Starts</Label>
                <input
                  id={`fs-${slot.id}`}
                  type="datetime-local"
                  disabled={!canManage}
                  className={field}
                  value={toLocalInput(slot.startsAt)}
                  onChange={(event) => event.target.value && updateSlot(slot.id, { startsAt: new Date(event.target.value).toISOString() })}
                />
              </div>
              <div>
                <Label htmlFor={`fe-${slot.id}`}>Ends</Label>
                <input
                  id={`fe-${slot.id}`}
                  type="datetime-local"
                  disabled={!canManage}
                  className={field}
                  value={toLocalInput(slot.endsAt)}
                  onChange={(event) => event.target.value && updateSlot(slot.id, { endsAt: new Date(event.target.value).toISOString() })}
                />
              </div>
              <div className="flex items-center gap-2 sm:pb-2">
                <Badge variant={live ? "success" : "muted"}>{live ? "Live" : ended ? "Ended" : "Scheduled"}</Badge>
                {canManage ? (
                  <button
                    type="button"
                    aria-label="Remove effect"
                    onClick={() => setConfig({ ...config, schedule: config.schedule.filter((item) => item.id !== slot.id) })}
                    className="rounded-full p-1.5 text-ivory/40 hover:bg-white/5 hover:text-red-300"
                  >
                    <Trash2 className="size-4" />
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {canManage ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" disabled={pending || config.schedule.length >= MAX_BACKGROUND_SLOTS} onClick={addSlot}>
            <Plus className="size-4" /> Schedule an effect
          </Button>
          <Button type="button" size="sm" disabled={pending} onClick={() => save(config)}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : null} Save background settings
          </Button>
        </div>
      ) : null}
    </div>
  );
}
