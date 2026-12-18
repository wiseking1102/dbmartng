import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAdmin } from "@/lib/auth/admin-auth";

// GET /api/admin/subscriptions?status=active — every vendor subscription
export async function GET(request: Request) {
  try {
    const admin = await authenticateAdmin(request, "payments.view");
    if (!admin) return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
    if (admin.role !== "admin") {
      return NextResponse.json({ error: "Only full admins can view subscriptions and revenue" }, { status: 403 });
    }

    const status = new URL(request.url).searchParams.get("status");
    const db = createAdminClient() as any;
    let query = db
      .from("subscriptions")
      .select("id, vendor_id, user_id, tier, status, price_paid, currency, current_period_start, current_period_end, cancelled_at, created_at")
      .order("created_at", { ascending: false })
      .limit(500);
    if (status && status !== "all") query = query.eq("status", status);
    const { data, error } = await query;
    if (error) {
      console.error("Subscriptions fetch error:", error);
      return NextResponse.json({ error: "Failed to fetch subscriptions" }, { status: 500 });
    }
    const rows = (data as any[]) || [];
    const vendorIds = [...new Set(rows.map((r) => r.vendor_id).filter(Boolean))];
    const userIds = [...new Set(rows.map((r) => r.user_id).filter(Boolean))];
    const [{ data: vendors }, { data: users }] = await Promise.all([
      vendorIds.length ? db.from("vendor_profiles").select("id, business_name, slug").in("id", vendorIds) : { data: [] },
      userIds.length ? db.from("users").select("id, email, full_name").in("id", userIds) : { data: [] },
    ]);
    const vm = new Map((vendors as any[]).map((v) => [v.id, v]));
    const um = new Map((users as any[]).map((u) => [u.id, u]));
    const out = rows.map((r) => ({ ...r, vendor: vm.get(r.vendor_id) ?? null, user: um.get(r.user_id) ?? null }));
    const revenue = out.filter((r) => r.status === "active").reduce((n, r) => n + Number(r.price_paid || 0), 0);
    return NextResponse.json({ success: true, data: out, summary: { total: out.length, active: out.filter((r) => r.status === "active").length, revenue } });
  } catch (err) {
    console.error("Subscriptions error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
