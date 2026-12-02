import { NextResponse } from "next/server";
import { alertSchema } from "@/lib/validation";
import { saveAlert } from "@/lib/repository/engagement";
import { trackRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limited = await trackRateLimit(request, "alerts", 10, 300);
  if (limited) return limited;

  try {
    const payload = alertSchema.parse(await request.json());
    await saveAlert(payload);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Invalid request" }, { status: 400 });
  }
}