import { NextResponse } from "next/server";
import { authenticateFullAdmin } from "@/lib/auth/admin-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { layout, esc, sendBulkEmails } from "@/lib/email";

export const maxDuration = 60;

async function requireFullAdmin(request: Request) {
  const admin = await authenticateFullAdmin(request);
  if (!admin) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (admin.role !== "admin") return { error: NextResponse.json({ error: "Only full admins can message vendors" }, { status: 403 }) };
  return { admin };
}

// GET /api/admin/broadcast?q=name — find vendors to message; no q returns the audience size.
export async function GET(request: Request) {
  const auth = await requireFullAdmin(request);
  if ("error" in auth) return auth.error;
  const db = createAdminClient() as any;
  const q = (new URL(request.url).searchParams.get("q") || "").trim().replace(/[%,()]/g, " ").slice(0, 60);

  if (!q) {
    const { count } = await db.from("vendor_profiles").select("id", { count: "exact", head: true });
    return NextResponse.json({ total: count ?? 0 });
  }
  const { data, error } = await db
    .from("vendor_profiles")
    .select("id, business_name, user_id, users!vendor_profiles_user_id_fkey(email, full_name)")
    .ilike("business_name", `%${q}%`)
    .limit(8);
  if (error) return NextResponse.json({ error: "Search failed" }, { status: 500 });
  return NextResponse.json({
    data: (data ?? []).map((v: any) => ({
      id: v.id,
      business_name: v.business_name,
      email: v.users?.email ?? null,
      owner: v.users?.full_name ?? null,
    })),
  });
}

// POST /api/admin/broadcast { audience: "all" | "vendor", vendorId?, subject, message, sendEmail, sendInApp }
export async function POST(request: Request) {
  const auth = await requireFullAdmin(request);
  if ("error" in auth) return auth.error;
  const admin = auth.admin;
  const body = await request.json().catch(() => null);

  const subject = String(body?.subject ?? "").trim().slice(0, 150);
  const message = String(body?.message ?? "").trim().slice(0, 5000);
  const audience = body?.audience === "vendor" ? "vendor" : "all";
  const wantEmail = body?.sendEmail !== false;
  const wantInApp = body?.sendInApp !== false;
  if (!subject || !message) return NextResponse.json({ error: "Add a subject and a message." }, { status: 400 });
  if (!wantEmail && !wantInApp) return NextResponse.json({ error: "Choose email, in-app, or both." }, { status: 400 });

  const db = createAdminClient() as any;
  let query = db.from("vendor_profiles").select("id, user_id, users!vendor_profiles_user_id_fkey(email)");
  if (audience === "vendor") {
    if (typeof body?.vendorId !== "string") return NextResponse.json({ error: "Choose a vendor." }, { status: 400 });
    query = query.eq("id", body.vendorId);
  }
  const { data: vendors, error } = await query.limit(5000);
  if (error) return NextResponse.json({ error: "Could not load vendors" }, { status: 500 });
  const targets = (vendors ?? []).filter((v: any) => v.user_id);
  if (!targets.length) return NextResponse.json({ error: "No vendors to message." }, { status: 404 });

  let inApp = 0;
  if (wantInApp) {
    const rows = targets.map((v: any) => ({
      user_id: v.user_id, type: "admin_message", title: subject, body: message, payload: { url: "/dashboard/vendor" },
    }));
    for (let i = 0; i < rows.length; i += 500) {
      const { error: insErr } = await db.from("notifications").insert(rows.slice(i, i + 500));
      if (!insErr) inApp += Math.min(500, rows.length - i);
    }
  }

  let emailResult: { sent: number; failed: number; error?: string } = { sent: 0, failed: 0 };
  if (wantEmail) {
    const html = layout({
      title: subject,
      subtitle: "A message from the DBMart team",
      body: `<p style="margin:0">${esc(message).replace(/\n/g, "<br>")}</p>`,
      cta: { label: "Open your dashboard", path: "/dashboard/vendor" },
    });
    const messages = targets
      .map((v: any) => v.users?.email as string | undefined)
      .filter((e: string | undefined): e is string => !!e)
      .map((to: string) => ({ to, subject, html }));
    emailResult = await sendBulkEmails(messages);
  }

  await db.from("admin_audit_log").insert({
    admin_user_id: admin.id,
    action: "admin_broadcast",
    target_id: audience === "vendor" ? body.vendorId : null,
    new_value: { audience, subject, recipients: targets.length, emailed: emailResult.sent, in_app: inApp },
  });

  return NextResponse.json({
    success: true,
    recipients: targets.length,
    emailed: emailResult.sent,
    emailFailed: emailResult.failed,
    inApp,
    warning: emailResult.error,
  });
}
