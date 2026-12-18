import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendEmail, layout, SITE_URL, esc } from "@/lib/email";

// POST /api/auth/send-code { email }
// Admin-allowlist sign-in code. We generate the one-time code with Supabase and email it
// ourselves (Resend) so the message always contains the 6-digit code AND a working link,
// whatever the Supabase dashboard email templates say.
export async function POST(request: Request) {
  try {
    const { email: raw } = await request.json();
    const email = String(raw || "").toLowerCase().trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
    }
    if (!(await consumeRateLimit(`${getClientIp(request)}:${email}`, "send_code", 4, 10))) {
      return NextResponse.json({ error: "Too many code requests. Wait a few minutes and try again." }, { status: 429 });
    }

    const admin = createAdminClient() as any;
    const { data: entry } = await admin.from("admin_allowlist").select("identifier").eq("identifier", email).maybeSingle();
    if (!entry) {
      return NextResponse.json({ error: "This email is not authorised for admin access" }, { status: 403 });
    }

    const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (error || !data?.properties?.email_otp) {
      console.error("send-code generateLink failed:", error?.message);
      return NextResponse.json({ error: "Could not create a sign-in code. Try again." }, { status: 500 });
    }
    const code: string = data.properties.email_otp;
    const hash: string = data.properties.hashed_token;

    const sent = await sendEmail({
      to: email,
      subject: "Your DBMart sign-in code",
      html: layout({
        title: "Your sign-in code",
        preheader: `Your DBMart code is ${code}`,
        body:
          `<p style="margin:0 0 14px">Type this code on the DBMart sign-in page:</p>` +
          `<div style="display:inline-block;background:#f7f5ee;border:1px dashed #d9cfa8;border-radius:12px;padding:12px 22px;font-size:30px;font-weight:800;letter-spacing:8px;color:#0a1f3d">${esc(code)}</div>` +
          `<p style="margin:16px 0 0;font-size:13px;color:#718096">Or tap the button to sign in on this device. If you didn't ask for this, ignore this email.</p>`,
        cta: { label: "Sign in", path: `/api/auth/confirm?token_hash=${encodeURIComponent(hash)}&type=magiclink` },
      }),
    });
    if (!sent.success) {
      console.error("send-code email failed:", sent.error);
      return NextResponse.json({ error: "We couldn't send the email. Please try again shortly." }, { status: 502 });
    }
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("send-code error:", e);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
