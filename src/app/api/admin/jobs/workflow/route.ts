import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAdmin } from "@/lib/auth/admin-auth";
import { sendEmail, layout, esc, SITE_URL } from "@/lib/email";

export const runtime = "nodejs";
const dbClient = () => createAdminClient() as any;

async function logEvent(db: any, applicationId: string, actorId: string, eventType: string, fromStatus: string | null, toStatus: string | null, note?: string, metadata: Record<string, unknown> = {}) {
  const { error } = await db.from("job_recruitment_events").insert({
    application_id: applicationId, actor_id: actorId, event_type: eventType,
    from_status: fromStatus, to_status: toStatus, note: note || null, metadata,
  });
  if (error) console.error("[recruitment] event log failed", error);
}
async function changeStatus(db: any, app: any, status: string, actorId: string, event: string, note?: string) {
  const { error } = await db.from("job_applications").update({ status, reviewed_by: actorId }).eq("id", app.id);
  if (error) throw error;
  await logEvent(db, app.id, actorId, event, app.status, status, note);
}
function emailBody(first: string, paragraphs: string, cta?: {label:string;path:string}) {
  return layout({ title: "DBMart recruitment update", body: "<p>Hello " + esc(first) + ",</p>" + paragraphs,
    cta: cta ? { label: cta.label, path: cta.path } : undefined,
    note: "This message was sent by the DBMart Nigeria recruitment team. Reply to this email if you need assistance." });
}

export async function GET(request: Request) {
  try {
    const admin = await authenticateAdmin(request, "jobs.view");
    if (!admin) return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
    const db = dbClient();
    const { data: apps, error } = await db.from("job_applications").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    const ids = (apps || []).map((a: any) => a.id);
    if (!ids.length) return NextResponse.json({ success: true, data: [] });
    const [sessions, reviews, finals, offers, tasks, events] = await Promise.all([
      db.from("job_interview_sessions").select("id,application_id,status,expires_at,started_at,submitted_at,job_interview_responses(id,question_text,answer,position)").in("application_id", ids),
      db.from("job_interview_reviews").select("*").in("application_id", ids),
      db.from("job_final_interviews").select("*").in("application_id", ids),
      db.from("job_offers").select("id,application_id,role_title,employment_type,compensation_amount,currency,start_date,expires_at,status,responded_at").in("application_id", ids),
      db.from("job_onboarding_tasks").select("*").in("application_id", ids).order("created_at"),
      db.from("job_recruitment_events").select("*").in("application_id", ids).order("created_at", { ascending: false }),
    ]);
    for (const result of [sessions,reviews,finals,offers,tasks,events]) if (result.error) throw result.error;
    const mapBy = (rows: any[]) => new Map((rows || []).map((r: any) => [r.application_id, r]));
    const sessionMap = mapBy(sessions.data || []), reviewMap = mapBy(reviews.data || []), finalMap = mapBy(finals.data || []), offerMap = mapBy(offers.data || []);
    const group = (rows: any[]) => {
      const m = new Map<string, any[]>();
      for (const row of rows || []) m.set(row.application_id, [...(m.get(row.application_id) || []), row]);
      return m;
    };
    const taskMap = group(tasks.data || []), eventMap = group(events.data || []);
    return NextResponse.json({ success: true, data: (apps || []).map((a: any) => ({
      ...a, interview: sessionMap.get(a.id) || null, review: reviewMap.get(a.id) || null,
      finalInterview: finalMap.get(a.id) || null, offer: offerMap.get(a.id) || null,
      onboardingTasks: taskMap.get(a.id) || [], events: eventMap.get(a.id) || [],
    })) });
  } catch (error) {
    console.error("[recruitment] GET", error);
    return NextResponse.json({ error: "Could not load recruitment workflow. Confirm migration 005 is applied." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await authenticateAdmin(request, "jobs.review");
    if (!admin) return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
    const body = await request.json();
    const { applicationId, action } = body || {};
    if (!applicationId || typeof applicationId !== "string" || typeof action !== "string")
      return NextResponse.json({ error: "Application and action are required." }, { status: 400 });
    const db = dbClient();
    const { data: app, error: appError } = await db.from("job_applications").select("*").eq("id", applicationId).maybeSingle();
    if (appError || !app) return NextResponse.json({ error: "Applicant not found." }, { status: 404 });
    const first = String(app.full_name || "there").trim().split(/\s+/)[0];
    const now = new Date().toISOString();

    if (action === "evaluate") {
      const keys = ["communication","roleKnowledge","problemSolving","experience","professionalism"] as const;
      const cols = ["communication_score","role_knowledge_score","problem_solving_score","experience_score","professionalism_score"];
      const values = keys.map((k) => Number(body.scores?.[k]));
      if (values.some((v) => !Number.isInteger(v) || v < 1 || v > 5))
        return NextResponse.json({ error: "Score every criterion from 1 to 5." }, { status: 400 });
      const recommendation = body.recommendation;
      if (!["shortlisted","hold","rejected"].includes(recommendation))
        return NextResponse.json({ error: "Choose a valid recommendation." }, { status: 400 });
      const payload: any = { application_id: app.id, reviewer_id: admin.id, overall_score: values.reduce((a,b)=>a+b,0)/values.length, recommendation, notes: String(body.notes || "").slice(0,5000), updated_at: now };
      cols.forEach((c,i) => payload[c] = values[i]);
      const { error } = await db.from("job_interview_reviews").upsert(payload, { onConflict: "application_id" });
      if (error) throw error;
      const next = recommendation === "shortlisted" ? "shortlisted" : "interview_reviewed";
      await changeStatus(db, app, next, admin.id, "interview_evaluated", String(body.notes || "").slice(0,500));
      return NextResponse.json({ success: true, message: "Evaluation saved." });
    }

    if (action === "schedule_final") {
      const scheduledAt = new Date(body.scheduledAt);
      if (!body.scheduledAt || Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() < Date.now() - 60000)
        return NextResponse.json({ error: "Choose a valid future interview date and time." }, { status: 400 });
      const meetingUrl = String(body.meetingUrl || "").trim();
      const location = String(body.location || "").trim();
      if (!meetingUrl && !location) return NextResponse.json({ error: "Add a meeting link or physical location." }, { status: 400 });
      if (meetingUrl && !/^https?:\/\//i.test(meetingUrl)) return NextResponse.json({ error: "Meeting link must begin with https:// or http://." }, { status: 400 });
      const schedule = { application_id: app.id, scheduled_at: scheduledAt.toISOString(), timezone: String(body.timezone || "Africa/Lagos").slice(0,80), meeting_url: meetingUrl || null, location: location || null, notes: String(body.notes || "").slice(0,2000), status: "scheduled", created_by: admin.id, updated_at: now };
      const { error } = await db.from("job_final_interviews").upsert(schedule, { onConflict: "application_id" });
      if (error) throw error;
      await changeStatus(db, app, "final_interview", admin.id, "final_interview_scheduled", "Final interview scheduled for " + scheduledAt.toISOString());
      const where = meetingUrl ? '<p><strong>Meeting link:</strong> <a href="' + esc(meetingUrl) + '">' + esc(meetingUrl) + '</a></p>' : '<p><strong>Location:</strong> ' + esc(location) + '</p>';
      const sent = await sendEmail({ to: app.email, subject: "Final interview invitation | DBMart Nigeria", replyTo: "careers@dbmart.ng",
        html: emailBody(first, "<p>You have been shortlisted for the final interview for <strong>" + esc(app.role_interest) + "</strong>.</p><p><strong>Date and time:</strong> " + esc(scheduledAt.toLocaleString("en-NG", { timeZone: schedule.timezone })) + " (" + esc(schedule.timezone) + ")</p>" + where + (schedule.notes ? "<p>" + esc(schedule.notes) + "</p>" : "") + "<p>Please reply to confirm your availability. If you need to reschedule, contact careers@dbmart.ng.</p>") });
      if (!sent.success) return NextResponse.json({ success: true, warning: "Schedule saved, but the email could not be sent: " + sent.error });
      return NextResponse.json({ success: true, message: "Final interview scheduled and candidate notified." });
    }

    if (action === "update_final_status") {
      if (!["completed", "cancelled", "rescheduled"].includes(body.status)) return NextResponse.json({ error: "Choose a valid final interview status." }, { status: 400 });
      const { error } = await db.from("job_final_interviews").update({ status: body.status, updated_at: now }).eq("application_id", app.id);
      if (error) throw error;
      await logEvent(db, app.id, admin.id, "final_interview_" + body.status, app.status, app.status, "Final interview marked " + body.status + ".");
      return NextResponse.json({ success: true, message: "Final interview status updated." });
    }

    if (action === "reject") {
      const reason = String(body.reason || "").slice(0,2000);
      await changeStatus(db, app, "rejected", admin.id, "application_rejected", reason);
      const sent = await sendEmail({ to: app.email, subject: "Update on your DBMart application", replyTo: "careers@dbmart.ng",
        html: emailBody(first, "<p>Thank you for the time and care you put into your application and interview for <strong>" + esc(app.role_interest) + "</strong>.</p><p>After careful consideration, we will not be progressing your application at this time.</p>" + (reason ? "<p>Additional feedback: " + esc(reason) + "</p>" : "") + "<p>We appreciate your interest in DBMart Nigeria and wish you the very best.</p>") });
      return NextResponse.json({ success: true, message: sent.success ? "Candidate rejected and notified." : "Decision saved, but email failed: " + sent.error });
    }

    if (action === "send_offer") {
      const amount = Number(body.compensationAmount);
      const startDate = String(body.startDate || "");
      const expiresAt = body.expiresAt ? new Date(body.expiresAt) : new Date(Date.now() + 5 * 86400000);
      const roleTitle = String(body.roleTitle || app.role_interest).trim().slice(0,180);
      const employmentType = String(body.employmentType || "").trim().slice(0,80);
      if (!roleTitle || !employmentType || !Number.isFinite(amount) || amount < 0 || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now())
        return NextResponse.json({ error: "Enter the role, employment type, valid compensation, start date and future offer expiry." }, { status: 400 });
      const token = randomBytes(32).toString("base64url");
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const { error } = await db.from("job_offers").upsert({
        application_id: app.id, role_title: roleTitle, employment_type: employmentType, compensation_amount: amount,
        currency: "NGN", compensation_frequency: String(body.compensationFrequency || "Monthly").slice(0,40), offer_terms: String(body.offerTerms || "").slice(0,5000), start_date: startDate, expires_at: expiresAt.toISOString(), token_hash: tokenHash,
        status: "pending", responded_at: null, created_by: admin.id, updated_at: now,
      }, { onConflict: "application_id" });
      if (error) throw error;
      await changeStatus(db, app, "offer_pending", admin.id, "offer_sent", "Offer sent; expires " + expiresAt.toISOString());
      const path = "/offer/" + token;
      const sent = await sendEmail({ to: app.email, subject: "Employment offer from DBMart Nigeria", replyTo: "careers@dbmart.ng",
        html: emailBody(first, "<p>We are pleased to offer you the position of <strong>" + esc(roleTitle) + "</strong> at DBMart Nigeria.</p><p><strong>Employment type:</strong> " + esc(employmentType) + "</p><p><strong>Compensation:</strong> ₦" + amount.toLocaleString("en-NG") + " " + esc(String(body.compensationFrequency || "Monthly")) + "</p>" + (body.offerTerms ? "<p><strong>Additional terms:</strong> " + esc(String(body.offerTerms).slice(0,5000)) + "</p>" : "") + "<p><strong>Proposed start date:</strong> " + esc(startDate) + "</p><p>Please review the offer terms and accept or decline using your private link before <strong>" + esc(expiresAt.toLocaleString("en-NG", {timeZone:"Africa/Lagos"})) + " WAT</strong>.</p>", { label: "Review employment offer", path }) });
      if (!sent.success) return NextResponse.json({ success: true, warning: "Offer saved, but the email failed: " + sent.error });
      return NextResponse.json({ success: true, message: "Offer sent." });
    }

    if (action === "update_task") {
      const taskId = String(body.taskId || "");
      const status = body.status;
      if (!taskId || !["todo","in_progress","done","blocked"].includes(status))
        return NextResponse.json({ error: "A valid onboarding task and status are required." }, { status: 400 });
      const { error } = await db.from("job_onboarding_tasks").update({ status, assigned_to: body.assignedTo ? String(body.assignedTo).slice(0,180) : null, due_date: body.dueDate || null, completed_at: status === "done" ? now : null, updated_at: now }).eq("id", taskId).eq("application_id", app.id);
      if (error) throw error;
      await logEvent(db, app.id, admin.id, "onboarding_task_updated", app.status, app.status, String(body.taskTitle || "Onboarding task") + ": " + status, { taskId, status });
      const { data: remaining, error: remainingError } = await db.from("job_onboarding_tasks").select("status").eq("application_id", app.id);
      if (!remainingError && remaining?.length && remaining.every((task: any) => task.status === "done") && app.status !== "hired") {
        await changeStatus(db, app, "hired", admin.id, "onboarding_completed", "All onboarding checklist items completed.");
      }
      return NextResponse.json({ success: true });
    }

    if (action === "withdraw") {
      await changeStatus(db, app, "withdrawn", admin.id, "application_withdrawn", String(body.reason || "").slice(0,1000));
      return NextResponse.json({ success: true, message: "Application marked as withdrawn." });
    }

    return NextResponse.json({ error: "Unsupported recruitment action." }, { status: 400 });
  } catch (error) {
    console.error("[recruitment] PATCH", error);
    return NextResponse.json({ error: "The recruitment action could not be completed. Check the migration and try again." }, { status: 500 });
  }
}
