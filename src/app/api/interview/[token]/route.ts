import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { questionsForRole } from "@/lib/jobs/interview";
import { notifyAdmins } from "@/lib/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ token: string }> };

async function findSession(token: string) {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const hash = createHash("sha256").update(token).digest("hex");
  const db = createAdminClient() as any;
  const { data, error } = await db.from("job_interview_sessions")
    .select("id, application_id, status, expires_at, started_at, submitted_at, job_applications(full_name, role_interest)")
    .eq("token_hash", hash).maybeSingle();
  if (error || !data) return null;
  return { db, session: data };
}
const isExpired = (s: any) => new Date(s.expires_at).getTime() < Date.now();

export async function GET(_request: Request, { params }: Context) {
  try {
    const { token } = await params;
    const found = await findSession(token);
    if (!found) return NextResponse.json({ error: "This interview link is invalid or has been replaced." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    const { db, session } = found;
    if (isExpired(session) && session.status !== "submitted") {
      await db.from("job_interview_sessions").update({ status: "expired" }).eq("id", session.id);
      return NextResponse.json({ error: "This interview link has expired. Contact careers@dbmart.ng for help." }, { status: 410, headers: { "Cache-Control": "no-store" } });
    }
    if (["revoked", "expired"].includes(session.status)) return NextResponse.json({ error: "This interview link is no longer active. Contact careers@dbmart.ng." }, { status: 410, headers: { "Cache-Control": "no-store" } });
    const { data: responses } = await db.from("job_interview_responses").select("question_key, answer").eq("session_id", session.id);
    const applicant = Array.isArray(session.job_applications) ? session.job_applications[0] : session.job_applications;
    return NextResponse.json({
      success: true,
      applicant: { firstName: String(applicant?.full_name || "Applicant").trim().split(/\s+/)[0], role: applicant?.role_interest || "the role" },
      status: session.status, submittedAt: session.submitted_at,
      questions: questionsForRole(applicant?.role_interest || "other"), answers: responses || [],
    }, { headers: { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer" } });
  } catch (error) {
    console.error("[interview] GET error:", error);
    return NextResponse.json({ error: "We couldn't load this interview. Please try again." }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const { token } = await params;
    const found = await findSession(token);
    if (!found) return NextResponse.json({ error: "This interview link is invalid or has been replaced." }, { status: 404 });
    const { db, session } = found;
    if (isExpired(session)) return NextResponse.json({ error: "This interview link has expired." }, { status: 410 });
    if (["revoked", "expired"].includes(session.status)) return NextResponse.json({ error: "This interview link is no longer active." }, { status: 410 });
    if (session.status === "submitted") return NextResponse.json({ error: "This interview has already been submitted." }, { status: 409 });
    const body = await request.json();

    if (body.action === "start") {
      const { error } = await db.from("job_interview_sessions").update({
        status: "in_progress", started_at: session.started_at || new Date().toISOString(), updated_at: new Date().toISOString(),
      }).eq("id", session.id);
      if (error) return NextResponse.json({ error: "Could not start the interview." }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    const appResult = await db.from("job_applications").select("full_name, role_interest").eq("id", session.application_id).single();
    const applicant = appResult.data;
    const questions = questionsForRole(applicant?.role_interest || "other");
    const allowed = new Map(questions.map((q, index) => [q.key, { ...q, position: index }]));
    const input = Array.isArray(body.answers) ? body.answers : [];
    if (!["save", "submit"].includes(body.action) || input.length === 0) return NextResponse.json({ error: "Interview answers are required." }, { status: 400 });
    const rows = [];
    for (const item of input) {
      const q = allowed.get(item?.questionKey);
      if (!q || typeof item?.answer !== "string" || item.answer.trim().length < 2 || item.answer.length > 5000) {
        return NextResponse.json({ error: "Please provide a valid answer for each question." }, { status: 400 });
      }
      rows.push({ session_id: session.id, question_key: q.key, question_text: q.prompt, answer: item.answer.trim(), position: q.position, updated_at: new Date().toISOString() });
    }
    const { error: saveError } = await db.from("job_interview_responses").upsert(rows, { onConflict: "session_id,question_key" });
    if (saveError) return NextResponse.json({ error: "We couldn't save your answers. Please try again." }, { status: 500 });
    if (body.action === "save") {
      await db.from("job_interview_sessions").update({ status: "in_progress", started_at: session.started_at || new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", session.id);
      return NextResponse.json({ success: true, saved: rows.length });
    }
    const { count, error: countError } = await db.from("job_interview_responses").select("id", { count: "exact", head: true }).eq("session_id", session.id);
    if (countError || count !== questions.length) return NextResponse.json({ error: "Please answer every question before submitting." }, { status: 400 });
    const { error: submitError } = await db.from("job_interview_sessions").update({ status: "submitted", submitted_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", session.id);
    if (submitError) return NextResponse.json({ error: "Your answers were saved, but submission did not complete. Please try again." }, { status: 500 });
    const { error: appStatusError } = await db.from("job_applications").update({ status: "interview_submitted" }).eq("id", session.application_id);
    if (appStatusError) console.error("[interview] Application stage update failed:", appStatusError);
    else await db.from("job_recruitment_events").insert({ application_id: session.application_id, event_type: "interview_submitted", from_status: "invited", to_status: "interview_submitted", note: "Candidate submitted the written interview." });
    await notifyAdmins({ type: "job_interview_submitted", title: "Interview submitted", body: (applicant?.full_name || "An applicant") + " has completed their DBMart interview for " + (applicant?.role_interest || "a role") + ".", url: "/dashboard/admin/jobs", ctaLabel: "Review interview" });
    return NextResponse.json({ success: true, submitted: true });
  } catch (error) {
    console.error("[interview] POST error:", error);
    return NextResponse.json({ error: "We couldn't process your interview. Please try again." }, { status: 500 });
  }
}
