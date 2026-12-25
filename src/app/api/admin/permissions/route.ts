import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAdmin } from "@/lib/auth/admin-auth";
import { ALL_PERMISSION_KEYS } from "@/lib/permissions";

export async function GET(request: Request) {
  try {
    const caller = await authenticateAdmin(request);
    if (!caller) return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });

    if (caller.role === "admin") {
      return NextResponse.json({ success: true, permissions: ALL_PERMISSION_KEYS });
    }

    const admin = createAdminClient() as any;
    const { data: staff, error: staffError } = await admin
      .from("sub_admins")
      .select("id, status")
      .eq("user_id", caller.id)
      .maybeSingle();

    if (staffError) {
      console.error("Sub-admin permission lookup error:", staffError);
      return NextResponse.json({ error: "Could not load your admin permissions" }, { status: 500 });
    }

    if (!staff || staff.status !== "active") {
      return NextResponse.json({ error: "Your sub-admin access is not active" }, { status: 403 });
    }

    const { data: grants, error: grantsError } = await admin
      .from("sub_admin_permissions")
      .select("permission_key")
      .eq("sub_admin_id", staff.id)
      .eq("granted", true);

    if (grantsError) {
      console.error("Sub-admin grants lookup error:", grantsError);
      return NextResponse.json({ error: "Could not load your admin permissions" }, { status: 500 });
    }

    const permissions = (grants || [])
      .map((grant: { permission_key?: string }) => grant.permission_key)
      .filter((key: string | undefined): key is string => !!key && ALL_PERMISSION_KEYS.includes(key));

    return NextResponse.json({ success: true, permissions });
  } catch (error) {
    console.error("Admin permissions API error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
