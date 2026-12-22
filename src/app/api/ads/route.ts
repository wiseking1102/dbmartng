import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const PLACEMENTS = ["home", "browse", "listing", "category"];

// GET /api/ads?placement=home&category=<uuid>  (public) — active ads for a slot, best priority first.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const placement = searchParams.get("placement") || "";
  if (!PLACEMENTS.includes(placement)) return NextResponse.json({ data: [] });
  const category = searchParams.get("category");
  const now = new Date().toISOString();

  const db = createAdminClient() as any;
  const { data, error } = await db
    .from("company_ads")
    .select("id, title, description, sponsor_name, cta_label, banner_url, mobile_banner_url, media_urls, open_in_new_tab, target_category_id, priority")
    .eq("is_active", true)
    .lte("starts_at", now)
    .gte("ends_at", now)
    .contains("placements", [placement])
    .order("priority", { ascending: false })
    .limit(20);
  if (error) return NextResponse.json({ data: [] });

  // Relevance: a category-targeted ad only shows on that category (and neutral slots like home never get it).
  const ads = (data ?? []).filter((a: any) => !a.target_category_id || a.target_category_id === category);
  const res = NextResponse.json({ data: ads.slice(0, 5).map(({ target_category_id, ...rest }: any) => rest) });
  res.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  return res;
}
