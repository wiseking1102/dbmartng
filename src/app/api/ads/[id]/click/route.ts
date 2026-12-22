import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeRateLimit } from "@/lib/rate-limit";

// GET /api/ads/:id/click — counts the click, then sends the visitor to the ad's destination.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const home = new URL("/", request.url);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.redirect(home);
  const db = createAdminClient() as any;
  const { data: ad } = await db.from("company_ads").select("destination_url").eq("id", id).maybeSingle();
  let dest: URL | null = null;
  try {
    dest = ad?.destination_url ? new URL(ad.destination_url) : null;
    if (dest && !["http:", "https:"].includes(dest.protocol)) dest = null;
  } catch {
    dest = null;
  }
  if (!dest) return NextResponse.redirect(home);
  const ip = (request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  if (await consumeRateLimit(`ad:${ip}`, "ad-click", 30, 60)) await db.rpc("record_ad_event", { p_ad_id: id, p_event: "click" });
  return NextResponse.redirect(dest, 302);
}
