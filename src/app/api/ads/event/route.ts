import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeRateLimit } from "@/lib/rate-limit";

// POST /api/ads/event { id, event: "impression" } — counted once per visitor per ad per session by the client.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const id = String(body?.id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || body?.event !== "impression") return NextResponse.json({ ok: false }, { status: 400 });
  const ip = (request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  if (!(await consumeRateLimit(`ad:${ip}`, "ad-event", 60, 60))) return NextResponse.json({ ok: false }, { status: 429 });
  await (createAdminClient() as any).rpc("record_ad_event", { p_ad_id: id, p_event: "impression" });
  return NextResponse.json({ ok: true });
}
