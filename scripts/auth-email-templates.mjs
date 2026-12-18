// Builds the Supabase auth email templates (branded) and optionally applies them.
//   node scripts/auth-email-templates.mjs            -> writes supabase/email-templates/*.html
//   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/auth-email-templates.mjs --apply
// The token is a personal access token from https://supabase.com/dashboard/account/tokens
import { writeFileSync, mkdirSync } from "node:fs";

const REF = "wnkurxheoroadoviwuxn";
const SITE = "https://dbmart.ng";
const CONFIRM = (type, extra = "") => `${SITE}/api/auth/confirm?token_hash={{ .TokenHash }}&type=${type}${extra}`;

const shell = ({ preheader, heading, lead, button, href, showCode = true, codeNote = "Or type this code on the sign-in page:", foot }) => `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preheader}</div>
<div style="background:#f1efe8;padding:28px 12px;font-family:'Segoe UI',Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:18px;overflow:hidden">
    <tr><td style="background:#0a1f3d;padding:22px 32px">
      <a href="${SITE}" style="font-size:22px;font-weight:800;letter-spacing:.2px;color:#ffffff;text-decoration:none">DBMart <span style="color:#e0b52f">NG</span></a>
      <div style="font-size:12px;color:#aab6c8;margin-top:2px">Nigeria's business directory and marketplace</div>
    </td></tr>
    <tr><td style="padding:34px 32px 8px">
      <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#0a1f3d">${heading}</h1>
      <p style="margin:0 0 26px;font-size:15px;line-height:1.65;color:#4a5568">${lead}</p>
      <a href="${href}" style="display:inline-block;background:#e0b52f;color:#0a1f3d;font-weight:700;font-size:15px;text-decoration:none;padding:14px 30px;border-radius:999px">${button}</a>
    </td></tr>
    ${showCode ? `<tr><td style="padding:26px 32px 4px">
      <p style="margin:0 0 8px;font-size:13px;color:#718096">${codeNote}</p>
      <div style="display:inline-block;background:#f7f5ee;border:1px dashed #d9cfa8;border-radius:12px;padding:12px 22px;font-size:28px;font-weight:800;letter-spacing:8px;color:#0a1f3d">{{ .Token }}</div>
      <p style="margin:10px 0 0;font-size:12px;color:#a0aec0">The code and the button both expire soon. Use only one.</p>
    </td></tr>` : ""}
    <tr><td style="padding:26px 32px 30px">
      <p style="margin:0;font-size:12px;line-height:1.6;color:#a0aec0">${foot}</p>
      <p style="margin:14px 0 0;font-size:12px;color:#a0aec0">DBMart NG · Asaba, Delta State, Nigeria · <a href="${SITE}/contact" style="color:#a0aec0">Contact us</a></p>
    </td></tr>
  </table>
</div>`;

const T = {
  confirmation: {
    subject: "Confirm your DBMart account",
    html: shell({ preheader: "One tap to finish creating your DBMart account.", heading: "Welcome to DBMart, confirm your email", lead: "You're one step away. Confirm your email to start browsing verified Nigerian businesses, or to set up your store.", button: "Confirm my email", href: CONFIRM("signup"), foot: "If you didn't create a DBMart account, you can safely ignore this email." }),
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
