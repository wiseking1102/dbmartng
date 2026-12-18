import { notify } from "@/lib/notify";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    if (!(await consumeRateLimit(getClientIp(request), "jobs_apply", 5, 60))) {
      return NextResponse.json({ error: "Too many applications. Try again later." }, { status: 429 });
    }
    const body = await request.json();
    const { fullName, email, phone, roleInterest, pitch } = body;
    const tooLong =
      [fullName, email, phone, roleInterest].some((v) => typeof v === "string" && v.length > 200) ||
      (typeof pitch === "string" && pitch.length > 5000);
    if (tooLong || typeof email !== "string" || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return NextResponse.json({ error: "Please check your details and try again" }, { status: 400 });
    }

    if (!fullName || !email || !roleInterest) {
      return NextResponse.json(
        { error: "fullName, email, and roleInterest are required" },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();

    const { data, error } = await adminClient.from("job_applications").insert({
      full_name: fullName,
      email,
      phone: phone || null,
      role_interest: roleInterest,
      pitch: pitch || null,
      status: "pending",
    } as never).select("id").single();

    if (error) {
      console.error("[jobs/apply] Insert error:", error);
      return NextResponse.json(
        { error: "Failed to submit application" },
        { status: 500 }
      );
    }

    const first = String(fullName).split(" ")[0];
    await notify({
      email,
      type: "job_received",
      title: "We received your DBMart application",
      body: `Hi ${first}, thanks for applying for ${roleInterest}. Our team will review it and email you with an update.`,
    });
    const { data: admins } = await adminClient.from("users").select("id").in("role", ["admin"]);
    for (const a of ((admins as unknown as { id: string }[]) || [])) {
      await notify({ userId: a.id, type: "job_application", title: "New job application", body: `${fullName} applied for ${roleInterest}.`, url: "/dashboard/admin/jobs", ctaLabel: "Review application" });
    }

    return NextResponse.json({ success: true, data });
  } catch (err) {
    console.error("[jobs/apply] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
