import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProPrice, getFreeListingLimit, getPromoPrices } from "@/lib/platform-settings";

// Only settings that are safe to show every visitor.
export async function GET() {
  const admin = createAdminClient() as any;
  const { data } = await admin.from("platform_settings").select("key, value").in("key", ["live_chat_url", "support_email", "tawk_property_id", "tawk_widget_id"]);
  const out: Record<string, any> = {};
  for (const row of (data as { key: string; value: any }[] | null) ?? []) {
    const v = typeof row.value === "string" ? safeParse(row.value) : row.value;
    const s = v?.url ?? v?.email ?? v?.id;
    if (typeof s === "string" && s) out[row.key] = s;
  }
  for (const k of ["tawk_property_id", "tawk_widget_id"]) if (out[k] && !/^[A-Za-z0-9_-]+$/.test(out[k])) delete out[k];
  if (out.live_chat_url && !/^https?:\/\//i.test(out.live_chat_url)) delete out.live_chat_url;
  out.pro_price = await getProPrice();
  out.free_listing_limit = await getFreeListingLimit();
  out.promo_prices = await getPromoPrices();
  return NextResponse.json(out, { headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30" } });
}
function safeParse(s: string) { try { return JSON.parse(s); } catch { return null; } }
