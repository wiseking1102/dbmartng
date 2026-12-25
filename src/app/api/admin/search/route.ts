import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAdmin } from "@/lib/auth/admin-auth";
import { consumeRateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  try {
    const caller = await authenticateAdmin(request);
    if (!caller) return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });

    const url = new URL(request.url);
    const query = (url.searchParams.get("q") || "")
      .replace(/[^a-zA-Z0-9\s-]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80);

    if (query.length < 2) {
      return NextResponse.json({ error: "Enter at least 2 letters or numbers to search." }, { status: 400 });
    }

    if (!(await consumeRateLimit(caller.id, "admin_global_search", 30, 60))) {
      return NextResponse.json({ error: "Search limit reached. Try again shortly." }, { status: 429 });
    }

    const [canViewVendors, canViewListings] = await Promise.all([
      authenticateAdmin(request, "vendors.view"),
      authenticateAdmin(request, "listings.view"),
    ]);

    if (!canViewVendors && !canViewListings) {
      return NextResponse.json({ error: "You do not have permission to search vendors or listings." }, { status: 403 });
    }

    const admin = createAdminClient() as any;
    const pattern = `%${query}%`;
    let vendors: unknown[] = [];
    let listings: unknown[] = [];

    if (canViewVendors) {
      const { data, error } = await admin
        .from("vendor_profiles")
        .select("id, business_name, slug, city, state, is_verified")
        .or(`business_name.ilike.${pattern},slug.ilike.${pattern},city.ilike.${pattern},state.ilike.${pattern}`)
        .order("created_at", { ascending: false })
        .limit(8);
      if (error) {
        console.error("Admin vendor search error:", error);
        return NextResponse.json({ error: "Vendor search failed" }, { status: 500 });
      }
      vendors = data || [];
    }

    if (canViewListings) {
      const { data, error } = await admin
        .from("listings")
        .select("id, title, status, vendor_profiles!inner(business_name, slug)")
        .ilike("title", pattern)
        .order("created_at", { ascending: false })
        .limit(8);
      if (error) {
        console.error("Admin listing search error:", error);
        return NextResponse.json({ error: "Listing search failed" }, { status: 500 });
      }
      listings = data || [];
    }

    return NextResponse.json({ success: true, data: { vendors, listings } });
  } catch (error) {
    console.error("Admin global search error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
