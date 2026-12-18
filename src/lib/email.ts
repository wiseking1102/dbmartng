/**
 * Resend email delivery service for DBMartNG.
 *
 * Sends transactional emails: notifications, billing receipts, admin alerts.
 * Uses Resend API — requires RESEND_API_KEY env var.
 * Falls back silently to console.log when not configured (dev mode).
 */

const RESEND_API = "https://api.resend.com";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://dbmart.ng").replace(/\/$/, "");

/** HTML-escape anything user-supplied before it goes into an email. */
export function esc(v: unknown): string {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

let keyCache: { at: number; key: string } | null = null;

/** Resend key: RESEND_API_KEY env, else Admin > Settings "resend_api_key" (works without a redeploy). */
async function getApiKey(): Promise<string> {
  if (process.env.RESEND_API_KEY) return process.env.RESEND_API_KEY;
  if (keyCache && Date.now() - keyCache.at < 30_000) return keyCache.key;
  let key = "";
  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const { data } = await (createAdminClient() as any)
      .from("platform_settings").select("value").eq("key", "resend_api_key").maybeSingle();
    if (typeof data?.value?.key === "string") key = data.value.key.trim();
  } catch {}
  keyCache = { at: Date.now(), key };
  return key;
}

/**
 * Sender address: RESEND_FROM_EMAIL env, else Admin > Settings "transactional_from_email",
 * else noreply@dbmart.ng. The domain must be verified in Resend.
 */
async function getFromAddress(): Promise<string> {
  if (process.env.RESEND_FROM_EMAIL) return process.env.RESEND_FROM_EMAIL;
  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const { data } = await (createAdminClient() as any)
      .from("platform_settings").select("value").eq("key", "transactional_from_email").maybeSingle();
    const email = data?.value?.email;
    if (typeof email === "string" && email.includes("@")) return email.includes("<") ? email : `DBMart <${email}>`;
  } catch {}
  return "DBMart <noreply@dbmart.ng>";
}

interface EmailParams {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string;
}

interface SendBatchParams {
  emails: { to: string; subject: string; html: string }[];
}

/**
 * Send a transactional email via Resend.
 * Falls back to console.log when RESEND_API_KEY is not set (dev mode).
 */
export async function sendEmail(params: EmailParams): Promise<{ success: boolean; id?: string; error?: string }> {
  const from = params.from || (await getFromAddress());
  const RESEND_API_KEY = await getApiKey();

  if (!RESEND_API_KEY) {
    console.log("[Email] No RESEND_API_KEY configured — dev mode:");
    console.log(`  To: ${Array.isArray(params.to) ? params.to.join(", ") : params.to}`);
    console.log(`  Subject: ${params.subject}`);
    return { success: false, error: "No Resend API key configured (set RESEND_API_KEY or Admin > Settings > Resend API key)" };
  }

  try {
    const response = await fetch(`${RESEND_API}/emails`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: Array.isArray(params.to) ? params.to : [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text || undefined,
        reply_to: params.replyTo || undefined,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("[Email] Failed to send:", data);
      return { success: false, error: data?.message || `Resend error ${response.status}` };
    }

    return { success: true, id: data.id };
  } catch (err) {
    console.error("[Email] Send error:", err);
    return { success: false, error: "Could not reach Resend" };
  }
}

/**
 * Send emails in batch (for bulk notifications).
 */
export async function sendBatchEmails(params: SendBatchParams): Promise<{ success: boolean; sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;

  await Promise.allSettled(
    params.emails.map(async (email) => {
      const result = await sendEmail(email);
      if (result.success) sent++;
      else failed++;
    })
  );

  return { success: failed === 0, sent, failed };
}

/** Shared branded wrapper for every transactional email (matches the Supabase auth templates). */
export function layout(opts: { title: string; body: string; cta?: { label: string; path: string }; tone?: "default" | "alert"; preheader?: string }) {
  const accent = opts.tone === "alert" ? "#c53030" : "#0a1f3d";
  const button = opts.cta
    ? `<p style="margin:26px 0 0"><a href="${SITE_URL}${opts.cta.path}" style="display:inline-block;background:#e0b52f;color:#0a1f3d;font-weight:700;font-size:15px;text-decoration:none;padding:14px 30px;border-radius:999px">${esc(opts.cta.label)}</a></p>`
    : "";
  return `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(opts.preheader || opts.title)}</div>
<div style="background:#f1efe8;padding:28px 12px;font-family:'Segoe UI',Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:18px;overflow:hidden">
    <tr><td style="background:#0a1f3d;padding:22px 32px">
      <a href="${SITE_URL}" style="font-size:22px;font-weight:800;color:#ffffff;text-decoration:none">DBMart <span style="color:#e0b52f">NG</span></a>
      <div style="font-size:12px;color:#aab6c8;margin-top:2px">Nigeria's business directory and marketplace</div>
    </td></tr>
    <tr><td style="padding:34px 32px 10px">
      <h1 style="font-size:22px;line-height:1.3;color:${accent};margin:0 0 12px">${esc(opts.title)}</h1>
      <div style="font-size:15px;line-height:1.65;color:#4a5568">${opts.body}</div>
      ${button}
    </td></tr>
    <tr><td style="padding:26px 32px 30px">
      <p style="margin:0;font-size:12px;line-height:1.6;color:#a0aec0">You're getting this because of activity on your DBMart account. Need help? Reply to this email or visit <a href="${SITE_URL}/contact" style="color:#a0aec0">${SITE_URL.replace("https://", "")}/contact</a>.</p>
      <p style="margin:14px 0 0;font-size:12px;color:#a0aec0">DBMart NG · Asaba, Delta State, Nigeria</p>
    </td></tr>
  </table>
</div>`;
}

const p = (t: string) => `<p style="margin:0 0 12px">${t}</p>`;

/**
 * Pre-built email templates for transactional emails.
 * Every dynamic value is HTML-escaped.
 */
export const emailTemplates = {
  welcomeBuyer(name: string) {
    return { subject: "Welcome to DBMart", html: layout({ title: `Welcome, ${name}`, body: p("Browse verified Nigerian businesses and message vendors directly."), cta: { label: "Start browsing", path: "/browse" } }) };
  },
  welcomeVendor(name: string) {
    return { subject: "Your DBMart vendor account is ready", html: layout({ title: `Welcome, ${name}`, body: p("Your vendor account is set up. Complete your profile and add your first listing."), cta: { label: "Open dashboard", path: "/dashboard/vendor" } }) };
  },
  listingApproved(businessName: string, listingTitle: string) {
    return { subject: `"${listingTitle}" is now live on DBMart`, html: layout({ title: "Listing approved", body: p(`Your listing <strong>${esc(listingTitle)}</strong> for ${esc(businessName)} is live and visible to buyers.`), cta: { label: "View my listings", path: "/dashboard/vendor/listings" } }) };
  },
  listingRejected(businessName: string, listingTitle: string, reason: string) {
    return { subject: `"${listingTitle}" was not approved`, html: layout({ title: "Listing needs changes", body: p(`Your listing <strong>${esc(listingTitle)}</strong> for ${esc(businessName)} was not approved.`) + p(`<strong>Reason:</strong> ${esc(reason)}`) + p("Update the listing and it will be reviewed again."), cta: { label: "Edit listing", path: "/dashboard/vendor/listings" } }) };
  },
  subscriptionReceipt(businessName: string, amount: number, periodEnd: string) {
    return { subject: "Your DBMart Pro receipt", html: layout({ title: "Payment confirmed", body: p(`Thank you, ${esc(businessName)}. We received <strong>₦${amount.toLocaleString()}</strong> for DBMart Pro.`) + p(`Active until <strong>${esc(new Date(periodEnd).toLocaleDateString("en-NG"))}</strong>.`), cta: { label: "View billing", path: "/dashboard/vendor/billing" } }) };
  },
  paymentFailed(businessName: string) {
    return { subject: "Action needed: DBMart payment failed", html: layout({ tone: "alert", title: "Payment failed", body: p(`Hi ${esc(businessName)}, we couldn't process your subscription payment. Paystack will retry; please make sure your payment method is valid.`), cta: { label: "Update billing", path: "/dashboard/vendor/billing" } }) };
  },
  newInquiry(vendorName: string, buyerName: string, message: string) {
    return { subject: `New message from ${buyerName}`, html: layout({ title: "New customer message", body: p(`<strong>${esc(buyerName)}</strong> wrote:`) + `<blockquote style="border-left:3px solid #d4a017;margin:0 0 12px;padding-left:12px">${esc(message.slice(0, 500))}</blockquote>`, cta: { label: "Reply", path: "/dashboard/vendor/messages" } }) };
  },
  adminAlert(title: string, detail: string) {
    return { subject: `[DBMart alert] ${title}`, html: layout({ tone: "alert", title, body: p(esc(detail)), cta: { label: "Open admin", path: "/dashboard/admin" } }) };
  },
};
