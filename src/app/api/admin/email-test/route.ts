import { NextResponse } from "next/server";
import { authenticateAdmin } from "@/lib/auth/admin-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail, layout } from "@/lib/email";

// POST /api/admin/email-test — sends a test email to the signed-in admin and reports the real result.
export async function POST(request: Request) {
  const admin = await authenticateAdmin(request);
  if (admin?.role !== "admin") {
    return NextResponse.json({ error: "Only full admins can send a test email" }, { status: 403 });
  }
  const { data } = await (createAdminClient() as any).from("users").select("email").eq("id", admin.id).maybeSingle();
  const to = data?.email;
  if (!to) return NextResponse.json({ error: "Your account has no email address" }, { status: 400 });

  const result = await sendEmail({
    to,
    subject: "DBMart test email",
    html: layout({ title: "Email is working", body: "<p style=\"margin:0\">If you can read this, DBMart can send emails to vendors, sub-admins and applicants.</p>", cta: { label: "Open admin", path: "/dashboard/admin" } }),
  });
  if (!result.success) return NextResponse.json({ error: result.error || "Send failed" }, { status: 502 });
  return NextResponse.json({ success: true, to });
}
