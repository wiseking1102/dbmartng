import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Only settings that are safe to show every visitor.
export async function GET() {
  const admin = createAdminClient() as any;
  const { data } = await admin.from("platform_settings").select("key, value").in("key", ["live_chat_url", "support_email"]);
  const out: Record<string, string> = {};
  for (const row of (data as { key: string; value: any }[] | null) ?? []) {
    const v = typeof row.value === "string" ? safeParse(row.value) : row.value;
    const s = v?.url ?? v?.email;
    if (typeof s === "string" && s) out[row.key] = s;
  }
  if (out.live_chat_url && !/^https?:\/\//i.test(out.live_chat_url)) delete out.live_chat_url;
  return NextResponse.json(out, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
}
function safeParse(s: string) { try { return JSON.parse(s); } catch { return null; } }
