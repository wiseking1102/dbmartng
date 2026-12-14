import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAdmin } from "@/lib/auth/admin-auth";

// GET /api/admin/jobs?status=pending — Fetch job applications
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    const admin = await authenticateAdmin(request);
    if (admin?.role !== "admin") {
      return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
    }
    const adminClient = createAdminClient();

    let query = adminClient
      .from("job_applications")
      .select("*")
      .order("created_at", { ascending: false });

    if (status && status !== "all") {
      query = query.eq("status", status);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: "Failed to fetch applications" }, { status: 500 });
    }

    return NextResponse.json({ success: true, data });
  } catch (err) {
    console.error("[admin/jobs] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// PATCH /api/admin/jobs — Update application status
export async function PATCH(request: Request) {
  try {
    const { applicationId, action } = await request.json();
    if (!applicationId || !action) {
      return NextResponse.json({ error: "applicationId and action required" }, { status: 400 });
    }

    const validActions = ["reviewed", "invited", "rejected"];
    if (!validActions.includes(action)) {
      return NextResponse.json({ error: `action must be one of: ${validActions.join(", ")}` }, { status: 400 });
    }

    const admin = await authenticateAdmin(request);
    if (admin?.role !== "admin") {
      return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
    }
    const adminClient = createAdminClient();

    const { error } = await adminClient
      .from("job_applications")
      .update({
        status: action,
        reviewed_by: admin.id,
      } as never)
      .eq("id", applicationId);

    if (error) {
      return NextResponse.json({ error: "Failed to update application" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[admin/jobs] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
