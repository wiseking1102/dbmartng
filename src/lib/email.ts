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

/** Plain-text twin of an HTML email. A real text part is one of the strongest "this is a genuine message" signals. */
export function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)")
    .replace(/<br\s*\/?>|<\/p>|<\/h1>|<\/tr>|<\/blockquote>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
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
        text: params.text || htmlToText(params.html),
        reply_to: params.replyTo || "support@dbmart.ng",
        // Marks the message as automated account mail (not a newsletter) and keeps threads separate.
        headers: { "X-Entity-Ref-ID": crypto.randomUUID(), "Auto-Submitted": "auto-generated" },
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

/**
 * Shared branded wrapper for every transactional email. Apple-style: soft grey canvas, one big
 * rounded white card, app-icon style logo, pill button. Uses the website fonts (Figtree and
 * Bricolage Grotesque) in clients that load web fonts (Apple Mail, iOS, Android) and falls back
 * to the system font (SF on Apple devices) in Gmail and Outlook.
 */
export const EMAIL_FONT = "'Figtree','SF Pro Text',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
export const EMAIL_HEAD_FONT = "'Bricolage Grotesque','Figtree','SF Pro Display',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif";
const FONT_IMPORT = "@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700;800&family=Figtree:wght@400;500;700&display=swap');";

export function layout(opts: {
  title: string;
  body: string;
  cta?: { label: string; path: string };
  tone?: "default" | "alert";
  preheader?: string;
  subtitle?: string;
  note?: string;
}) {
  const accent = opts.tone === "alert" ? "#B91C1C" : "#0C336E";
  const button = opts.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:28px auto 6px"><tr><td align="center" style="background:#F59E0B;border-radius:999px"><a href="${SITE_URL}${opts.cta.path}" style="display:inline-block;padding:15px 34px;font-size:16px;font-weight:700;color:#0C336E;text-decoration:none;border-radius:999px">${esc(opts.cta.label)}</a></td></tr></table>`
    : "";
  const note = opts.note
    ? `<tr><td style="padding:0 36px 8px"><div style="background:#F5F5F7;border-radius:18px;padding:16px 20px;font-size:14px;line-height:1.55;color:#424245">${opts.note}</div></td></tr>`
    : "";
  return `<style>${FONT_IMPORT}</style>
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(opts.preheader || opts.subtitle || opts.title)}</div>
<div style="background:#F5F5F7;padding:32px 12px;font-family:${EMAIL_FONT}">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto">
    <tr><td align="center" style="padding:0 0 18px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td valign="middle" style="padding-right:10px"><img src="${SITE_URL}/brand/logo-mark.png" alt="DBMart" width="44" height="44" style="display:block;width:44px;height:44px;border-radius:12px;border:0"></td>
        <td valign="middle" style="font-family:${EMAIL_HEAD_FONT};font-size:20px;font-weight:800;color:#1D1D1F">DBMart <span style="color:#D98E04">Nigeria</span></td>
      </tr></table>
    </td></tr>
    <tr><td style="background:#FFFFFF;border-radius:28px;overflow:hidden">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="padding:40px 36px 8px;text-align:center">
          <h1 style="margin:0;font-family:${EMAIL_HEAD_FONT};font-size:30px;line-height:1.2;font-weight:800;letter-spacing:-0.5px;color:${accent}">${esc(opts.title)}</h1>
          ${opts.subtitle ? `<p style="margin:10px 0 0;font-size:17px;line-height:1.5;color:#6E6E73">${esc(opts.subtitle)}</p>` : ""}
        </td></tr>
        <tr><td style="padding:22px 36px 20px;font-size:16px;line-height:1.65;color:#1D1D1F;text-align:center">
          ${opts.body}
          ${button}
        </td></tr>
        ${note}
        <tr><td style="padding:12px 36px 36px;font-size:14px;color:#6E6E73;text-align:center">The DBMart Nigeria Team</td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:22px 12px 0;text-align:center">
      <p style="margin:0 0 10px;font-size:13px;color:#6E6E73">Follow us: <a href="https://www.instagram.com/dbmart.ng" style="color:#06C">Instagram</a> · <a href="https://www.tiktok.com/@dbmart.ng" style="color:#06C">TikTok</a> · <a href="https://www.facebook.com/dbmart.ng" style="color:#06C">Facebook</a> · <a href="https://whatsapp.com/channel/0029Vb9vluV1NCrVwKhaQL2g" style="color:#06C">WhatsApp</a></p>
      <p style="margin:0;font-size:12px;line-height:1.7;color:#86868B">Need help? Reply to this email or visit <a href="${SITE_URL}/contact" style="color:#06C">${SITE_URL.replace("https://", "")}/contact</a><br>DBMart Nigeria • Asaba, Delta State, Nigeria<br>© ${new Date().getFullYear()} DBMart Nigeria</p>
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

/**
 * Bulk send via Resend's batch endpoint (up to 100 emails per request, one email per recipient
 * so nobody sees anyone else's address). Returns how many were accepted.
 */
export async function sendBulkEmails(
  messages: { to: string; subject: string; html: string }[]
): Promise<{ sent: number; failed: number; error?: string }> {
  const key = await getApiKey();
  if (!key) return { sent: 0, failed: messages.length, error: "No Resend API key configured" };
  const from = await getFromAddress();
  let sent = 0;
  let failed = 0;
  let error: string | undefined;
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      const res = await fetch(`${RESEND_API}/emails/batch`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(chunk.map((m) => ({
          from, to: [m.to], subject: m.subject, html: m.html, text: htmlToText(m.html), reply_to: "support@dbmart.ng",
          headers: { "List-Unsubscribe": "<mailto:support@dbmart.ng?subject=Unsubscribe>", "X-Entity-Ref-ID": crypto.randomUUID() },
        }))),
      });
      if (res.ok) sent += chunk.length;
      else {
        failed += chunk.length;
        const d = await res.json().catch(() => null);
        error = d?.message || `Resend error ${res.status}`;
      }
    } catch {
      failed += chunk.length;
      error = "Could not reach Resend";
    }
    if (i + 100 < messages.length) await new Promise((r) => setTimeout(r, 600));
  }
  return { sent, failed, error };
}
