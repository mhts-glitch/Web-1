"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { draftBroadcastText, sendBroadcast } from "@/lib/broadcast";

const kind = z.enum(["announcement", "promotion", "new-device", "restock"]);

export async function draftBroadcastAction(input: { kind: string; facts: string }) {
  await requireOwner();
  const parsed = z.object({ kind, facts: z.string().trim().min(5).max(1500) }).safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "Describe the update in a few words first." };
  const draft = await draftBroadcastText(parsed.data.kind, parsed.data.facts);
  return { ok: true as const, ...draft };
}

export async function sendBroadcastAction(input: { kind: string; title: string; message: string }) {
  const actor = await requireOwner();
  const parsed = z
    .object({ kind, title: z.string().trim().min(3).max(160), message: z.string().trim().min(10).max(1000) })
    .safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the message" };
  const result = await sendBroadcast({ ...parsed.data, actorId: actor.id });
  revalidatePath("/admin/broadcasts");
  return { ok: true as const, result };
}
