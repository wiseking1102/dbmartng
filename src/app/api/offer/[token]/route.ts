import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail, layout, esc } from "@/lib/email";
import { notifyAdmins } from "@/lib/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ token: string }> };

async function lookup(token: string) {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const hash = createHash("sha256").update(token).digest("hex");
  const db = createAdminClient() as any;
  const { data, error } = await db.from("job_offers")
    .select("id,application_id,role_title,employment_type,compensation_amount,currency,compensation_frequency,offer_terms,start_date,expires_at,status,job_applications(full_name,email,role_interest)")
    .eq("token_hash", hash).maybeSingle();
  if (error || !data) return null;
  return { db, offer: data };
}

export async function GET(_request: Request, context: Context) {
  try {
    const { token } = await context.params;
    const found = await lookup(token);
    if (!found) return NextResponse.json({ error: "This offer link is invalid or no longer available." }, { status: 404 });
    const { offer } = found;
    if (offer.status === "pending" && new Date(offer.expires_at).getTime() <= Date.now()) {
      await found.db.from("job_offers").update({ status: "expired", updated_at: new Date().toISOString() }).eq("id", offer.id);
      return NextResponse.json({ error: "This offer has expired. Please contact careers@dbmart.ng." }, { status: 410 });
    }
    const app = Array.isArray(offer.job_applications) ? offer.job_applications[0] : offer.job_applications;
    return NextResponse.json({ success: true, data: {
      candidateName: app?.full_name || "Candidate", roleTitle: offer.role_title,
      employmentType: offer.employment_type, compensationAmount: offer.compensation_amount,
      currency: offer.currency, compensationFrequency: offer.compensation_frequency, offerTerms: offer.offer_terms, startDate: offer.start_date, expiresAt: offer.expires_at,
      status: offer.status,
    }});
  } catch (error) {
    console.error("[offer] GET", error);
    return NextResponse.json({ error: "Could not load this offer." }, { status: 500 });
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const { token } = await context.params;
    const found = await lookup(token);
    if (!found) return NextResponse.json({ error: "This offer link is invalid or no longer available." }, { status: 404 });
    const { db, offer } = found;
    if (offer.status !== "pending") return NextResponse.json({ error: "This offer has already been responded to or is no longer active." }, { status: 409 });
    if (new Date(offer.expires_at).getTime() <= Date.now()) {
      await db.from("job_offers").update({ status: "expired", updated_at: new Date().toISOString() }).eq("id", offer.id);
      return NextResponse.json({ error: "This offer has expired. Please contact careers@dbmart.ng." }, { status: 410 });
    }
    const body = await request.json();
    if (!["accepted","declined"].includes(body.decision)) return NextResponse.json({ error: "Choose accept or decline." }, { status: 400 });
    const now = new Date().toISOString();
    const { error: offerError } = await db.from("job_offers").update({ status: body.decision, responded_at: now, updated_at: now }).eq("id", offer.id).eq("status", "pending");
    if (offerError) throw offerError;
    const app = Array.isArray(offer.job_applications) ? offer.job_applications[0] : offer.job_applications;
    if (body.decision === "accepted") {
      const tasks = [
        ["Confirm employment details","Confirm the candidate's legal name, contact details and employment records."],
        ["Collect required documents","Collect and securely verify the documents required for employment."],
        ["Prepare employment agreement","Prepare and countersign the formal employment agreement."],
        ["Set up work accounts","Create approved company email, platform access and required accounts."],
        ["Assign manager and orientation","Assign the reporting manager and arrange the first-day orientation."],
        ["Share role expectations","Share responsibilities, working arrangements, policies and initial objectives."],
      ].map(([title, description]) => ({ application_id: offer.application_id, title, description, status: "todo" }));
      const { error: taskError } = await db.from("job_onboarding_tasks").upsert(tasks, { onConflict: "application_id,title", ignoreDuplicates: true });
      if (taskError) throw taskError;
      await db.from("job_applications").update({ status: "onboarding" }).eq("id", offer.application_id);
    } else {
      await db.from("job_applications").update({ status: "offer_declined" }).eq("id", offer.application_id);
    }
    await db.from("job_recruitment_events").insert({
      application_id: offer.application_id, event_type: body.decision === "accepted" ? "offer_accepted" : "offer_declined",
      from_status: "offer_pending", to_status: body.decision === "accepted" ? "onboarding" : "offer_declined",
      note: "Candidate responded to the employment offer.", metadata: { offer_id: offer.id },
    });
    const first = String(app?.full_name || "there").trim().split(/\s+/)[0];
    await sendEmail({ to: app.email, subject: body.decision === "accepted" ? "Offer accepted | DBMart Nigeria" : "Offer response received | DBMart Nigeria",
      replyTo: "careers@dbmart.ng", html: layout({
        title: body.decision === "accepted" ? "Welcome to DBMart" : "Offer response received",
        body: "<p>Hello " + esc(first) + ",</p>" + (body.decision === "accepted"
          ? "<p>Thank you for accepting our offer. Your onboarding process has now begun. The DBMart recruitment team will contact you with the next steps.</p>"
          : "<p>We have recorded your decision to decline the offer. Thank you for considering DBMart Nigeria, and we wish you the very best.</p>"),
      }) });
    await notifyAdmins({ type: "job_offer_response", title: body.decision === "accepted" ? "Offer accepted" : "Offer declined",
      body: (app?.full_name || "A candidate") + (body.decision === "accepted" ? " accepted" : " declined") + " the DBMart employment offer.",
      url: "/dashboard/admin/jobs/workflow", ctaLabel: "View recruitment" });
    return NextResponse.json({ success: true, decision: body.decision });
  } catch (error) {
    console.error("[offer] POST", error);
    return NextResponse.json({ error: "We could not record your response. Please contact careers@dbmart.ng." }, { status: 500 });
  }
}
