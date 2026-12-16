import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRequestUser } from "@/lib/auth/session-user";
import { consumeRateLimit } from "@/lib/rate-limit";

// POST: a buyer files a complaint against a vendor. Admins review it in Reports.
export async function POST(request: Request) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: "Sign in to report a vendor" }, { status: 401 });
    if (!(await consumeRateLimit(user.id, "complaints", 5, 60))) {
      return NextResponse.json({ error: "Too many reports. Try again later." }, { status: 429 });
    }
    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const vendorId = typeof b.vendorId === "string" ? b.vendorId : "";
    const reason = typeof b.reason === "string" ? b.reason.trim() : "";
    if (!vendorId) return NextResponse.json({ error: "Vendor is required" }, { status: 400 });
    if (reason.length < 10 || reason.length > 2000) {
      return NextResponse.json({ error: "Describe the problem in 10 to 2000 characters" }, { status: 400 });
    }

    const admin = createAdminClient() as any;
    const { data: me } = await admin.from("users").select("role, full_name").eq("id", user.id).maybeSingle();
    if (me?.role !== "buyer") {
      return NextResponse.json({ error: "Only buyer accounts can report vendors" }, { status: 403 });
    }
    const { data: vendor } = await admin.from("vendor_profiles").select("id, business_name, complaint_count").eq("id", vendorId).maybeSingle();
    if (!vendor) return NextResponse.json({ error: "Vendor not found" }, { status: 404 });

    const { data: open } = await admin
      .from("vendor_complaints").select("id").eq("buyer_id", user.id).eq("vendor_id", vendorId)
      .in("status", ["open", "investigating"]).limit(1);
    if (open?.length) {
      return NextResponse.json({ error: "You already have an open report for this vendor" }, { status: 409 });
    }

    const { error } = await admin.from("vendor_complaints").insert({ vendor_id: vendorId, buyer_id: user.id, reason });
    if (error) return NextResponse.json({ error: "Could not submit your report" }, { status: 500 });

    await admin.from("vendor_profiles").update({ complaint_count: (vendor.complaint_count ?? 0) + 1 }).eq("id", vendorId);

    const { data: admins } = await admin.from("users").select("id").in("role", ["admin", "sub_admin"]);
    if (admins?.length) {
      await admin.from("notifications").insert(
        admins.map((a: { id: string }) => ({
          user_id: a.id,
          type: "vendor_complaint",
          title: "New vendor complaint",
          body: `${me?.full_name || "A buyer"} reported ${vendor.business_name}.`,
          payload: { url: "/dashboard/admin/reports" },
        }))
      );
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
