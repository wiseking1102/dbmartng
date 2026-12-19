// Builds the Supabase auth email templates (branded) and optionally applies them.
//   node scripts/auth-email-templates.mjs            -> writes supabase/email-templates/*.html
//   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/auth-email-templates.mjs --apply
// The token is a personal access token from https://supabase.com/dashboard/account/tokens
import { writeFileSync, mkdirSync } from "node:fs";

const REF = "wnkurxheoroadoviwuxn";
const SITE = "https://dbmart.ng";
const CONFIRM = (type, extra = "") => `${SITE}/api/auth/confirm?token_hash={{ .TokenHash }}&type=${type}${extra}`;

const shell = ({ preheader, heading, lead, button, href, showCode = true, codeNote = "Or type this code on the sign-in page:", foot }) => `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preheader}</div>
<div style="background:#F1F5F9;padding:24px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#FFFFFF">
    <tr><td style="background:#0C336E;padding:24px 32px 8px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td valign="middle" style="padding-right:10px"><img src="${SITE}/brand/logo-mark.png" alt="DBMart" width="40" height="40" style="display:block;width:40px;height:40px;border-radius:50%;background:#FFFFFF;border:0"></td>
        <td valign="middle" style="font-size:20px;font-weight:700;color:#FFFFFF">DBMart <span style="color:#F59E0B">Nigeria</span></td>
      </tr></table>
    </td></tr>
    <tr><td style="background:#0C336E;padding:16px 32px 36px">
      <h1 style="margin:0;font-size:28px;line-height:1.3;font-weight:700;color:#FFFFFF">${heading}</h1>
      <p style="margin:8px 0 0;font-size:16px;line-height:1.55;color:#E2E8F0">${lead}</p>
    </td></tr>
    <tr><td style="padding:32px 32px 8px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#F59E0B;border-radius:6px"><a href="${href}" style="display:inline-block;padding:14px 22px;font-size:14px;font-weight:700;color:#0C336E;text-decoration:none">${button}</a></td></tr></table>
      ${showCode ? `<p style="margin:26px 0 8px;font-size:14px;color:#475569">${codeNote}</p>
      <div style="display:inline-block;background:#F1F5F9;border-radius:8px;padding:12px 22px;font-size:28px;font-weight:800;letter-spacing:8px;color:#0C336E">{{ .Token }}</div>
      <p style="margin:10px 0 0;font-size:12px;color:#64748B">The code and the button both expire soon. Use only one.</p>` : ""}
    </td></tr>
    <tr><td style="padding:16px 32px 24px">
      <div style="background:#F1F5F9;border-radius:8px;padding:16px 20px;font-size:14px;line-height:1.55;color:#1E293B">${foot}</div>
    </td></tr>
    <tr><td style="padding:0 32px 24px;font-size:15px;color:#1E293B">The DBMart Nigeria Team</td></tr>
    <tr><td style="padding:8px 32px 28px">
      <hr style="border:none;border-top:2px solid #eaeaea;margin:0 0 14px">
      <p style="margin:0;font-size:12px;line-height:1.6;color:#64748B;text-align:center">Need help? Visit <a href="${SITE}/contact" style="color:#1D4ED8">dbmart.ng/contact</a><br>DBMart Nigeria • Asaba, Delta State, Nigeria<br><a href="${SITE}" style="color:#1D4ED8">dbmart.ng</a> • © 2026 DBMart Nigeria</p>
    </td></tr>
  </table>
</div>`;

const T = {
  confirmation: {
    subject: "Confirm your DBMart account",
    html: shell({ preheader: "One tap to finish creating your DBMart account.", heading: "Welcome to DBMart, confirm your email", lead: "You're one step away. Confirm your email to start browsing verified Nigerian businesses, or to set up your store.", button: "Confirm my email", href: CONFIRM("signup"), foot: "<strong>Didn't create a DBMart account?</strong> You can safely ignore this email. No account is activated without confirmation." }),
  },
  magic_link: {
    subject: "Your DBMart sign-in code",
    html: shell({ preheader: "Tap to sign in, or use the 6-digit code.", heading: "Sign in to DBMart", lead: "Use the button below to sign in on this device. If you're signing in on a different device, type the code instead.", button: "Sign in", href: CONFIRM("email"), foot: "If you didn't ask to sign in, ignore this email. Nobody can get in without the link or code." }),
  },
  recovery: {
    subject: "Reset your DBMart password",
    html: shell({ preheader: "Choose a new password for your DBMart account.", heading: "Reset your password", lead: "We got a request to reset the password for your DBMart account. Tap below to choose a new one.", button: "Choose a new password", href: CONFIRM("recovery"), codeNote: "Link not opening? Use this code:", foot: "If you didn't request this, your password is still safe. You can ignore this email." }),
  },
  invite: {
    subject: "You've been invited to DBMart",
    html: shell({ preheader: "Accept your invitation to DBMart.", heading: "You're invited to DBMart", lead: "A DBMart admin invited you. Accept the invitation to set up your account.", button: "Accept invitation", href: CONFIRM("invite"), showCode: false, foot: "If you weren't expecting this invitation, ignore this email." }),
  },
  email_change: {
    subject: "Confirm your new DBMart email",
    html: shell({ preheader: "Confirm the change to your DBMart email address.", heading: "Confirm your new email", lead: "Confirm this address to finish changing the email on your DBMart account.", button: "Confirm new email", href: CONFIRM("email_change"), showCode: false, foot: "If you didn't request this change, secure your account by resetting your password." }),
  },
};

mkdirSync("supabase/email-templates", { recursive: true });
const files = { confirmation: "confirm-signup", magic_link: "magic-link", recovery: "reset-password", invite: "invite", email_change: "change-email" };
for (const [k, v] of Object.entries(T)) writeFileSync(`supabase/email-templates/${files[k]}.html`, v.html + "\n");
console.log("Wrote", Object.keys(T).length, "templates to supabase/email-templates/");

if (process.argv.includes("--apply")) {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!token) { console.error("Set SUPABASE_ACCESS_TOKEN first."); process.exit(1); }
  const body = {};
  for (const [k, v] of Object.entries(T)) {
    body[`mailer_subjects_${k}`] = v.subject;
    body[`mailer_templates_${k}_content`] = v.html;
  }
  const res = await fetch(`https://api.supabase.com/v1/projects/${REF}/config/auth`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  console.log(res.ok ? "Applied to Supabase." : `Failed: ${res.status} ${await res.text()}`);
}
