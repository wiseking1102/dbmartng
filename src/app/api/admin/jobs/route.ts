import { notify } from "@/lib/notify";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAdmin } from "@/lib/auth/admin-auth";
import { createHash, randomBytes } from "node:crypto";
import { sendEmail, layout, esc, SITE_URL } from "@/lib/email";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const admin = await authenticateAdmin(request, "jobs.view");
    if (!admin) return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
    const db = createAdminClient() as any;
    let query = db.from("job_applications").select("*").order("created_at", { ascending: false });
    if (status && status !== "all") query = query.eq("status", status);
    const { data, error } = await query;
    if (error) return NextResponse.json({ error: "Failed to fetch applications" }, { status: 500 });

    const ids = (data || []).map((item: { id: string }) => item.id);
    const result = ids.length ? await db.from("job_interview_sessions")
      .select("id, application_id, status, expires_at, started_at, submitted_at, job_interview_responses(id, question_key, question_text, answer, position)")
      .in("application_id", ids) : { data: [], error: null };
    if (result.error) console.error("[admin/jobs] Interview lookup failed:", result.error);
    const sessions = new Map((result.data || []).map((s: any) => [s.application_id, {
      ...s, job_interview_responses: (s.job_interview_responses || []).sort((a: any, b: any) => a.position - b.position),
    }]));
    return NextResponse.json({ success: true, data: (data || []).map((a: any) => ({ ...a, interview: sessions.get(a.id) || null })) });
  } catch (err) {
    console.error("[admin/jobs] GET error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { applicationId, action } = await request.json();
    if (!applicationId || !["reviewed", "invited", "rejected"].includes(action)) {
      return NextResponse.json({ error: "A valid applicationId and action are required" }, { status: 400 });
    }
    const admin = await authenticateAdmin(request, "jobs.review");
    if (!admin) return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
    const db = createAdminClient() as any;
    const { data: applicant, error: applicantError } = await db.from("job_applications")
      .select("id, full_name, email, role_interest").eq("id", applicationId).maybeSingle();
    if (applicantError || !applicant) return NextResponse.json({ error: "Applicant not found" }, { status: 404 });

    if (action === "invited") {
      const token = randomBytes(32).toString("base64url");
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const { error: sessionError } = await db.from("job_interview_sessions").upsert({
        application_id: applicant.id, token_hash: tokenHash, status: "invited",
        expires_at: expiresAt, started_at: null, submitted_at: null, updated_at: new Date().toISOString(),
      }, { onConflict: "application_id" });
      if (sessionError) {
        console.error("[admin/jobs] Session creation failed:", sessionError);
        return NextResponse.json({ error: "Could not create the interview invitation" }, { status: 500 });
      }

      const first = String(applicant.full_name || "there").trim().split(/\s+/)[0];
      const path = "/interview/" + token;
      const result = await sendEmail({
        to: applicant.email,
        subject: "You’re invited to interview for your role at DBMart",
        replyTo: "careers@dbmart.ng",
        html: layout({
          title: "You’re invited to interview at DBMart",
          subtitle: "Interview invitation · " + esc(String(applicant.role_interest || "the role")),
          preheader: "Your DBMart interview invitation and personal interview link are ready.",
          body: "<p style='margin:0 0 14px'>Hello " + esc(first) + ",</p><p style='margin:0 0 14px'>Good news. You are officially invited to the interview stage for the <strong>" + esc(String(applicant.role_interest || "role you applied for")) + "</strong> position at DBMart Nigeria.</p><p style='margin:0 0 14px'>Your interview is an online, written interview with 10 questions tailored to your role. It takes approximately 20–30 minutes and can be completed on your phone or computer. You may take your time, and your answers are saved as you continue through the questions.</p><p style='margin:0 0 14px'>Please use the button below to begin and submit your interview within 7 days of receiving this email. This personal link is assigned to you and should not be shared.</p><p style='margin:0'>The DBMart recruitment team will review your responses and contact you by email about the next step. If you need an adjustment or encounter a technical issue, reply to this email or contact careers@dbmart.ng.</p>",
          cta: { label: "Begin interview", path },
          note: "This personal link is for you only. Please do not forward it. It expires in 7 days.",
        }),
      });
      if (!result.success) {
        await db.from("job_interview_sessions").update({ status: "revoked", updated_at: new Date().toISOString() }).eq("application_id", applicant.id);
        return NextResponse.json({ error: result.error || "The invitation email could not be sent. No invitation was recorded." }, { status: 502 });
      }
      const { error: updateError } = await db.from("job_applications")
        .update({ status: "invited", reviewed_by: admin.id }).eq("id", applicant.id);
      if (updateError) {
        await db.from("job_interview_sessions").update({ status: "revoked", updated_at: new Date().toISOString() }).eq("application_id", applicant.id);
        return NextResponse.json({ error: "The email was sent, but the application status could not be updated. Check the applicant before retrying." }, { status: 500 });
      }
      return NextResponse.json({ success: true, message: "Interview invitation sent", expiresAt });
    }

    const { error } = await db.from("job_applications").update({ status: action, reviewed_by: admin.id }).eq("id", applicationId);
    if (error) return NextResponse.json({ error: "Failed to update application" }, { status: 500 });
    if (action === "rejected") {
      await notify({ email: applicant.email, type: "job_rejected", title: "Update on your DBMart application", body: "Thank you for applying for " + applicant.role_interest + ". We won't be moving forward with this application at this time. We appreciate the time you invested and wish you the best." });
    } else {
      await notify({ email: applicant.email, type: "job_reviewed", title: "Your DBMart application is under review", body: "Our recruitment team has reviewed your application and will contact you if you are selected for the next stage." });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[admin/jobs] PATCH error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
