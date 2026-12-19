// Builds the Supabase auth email templates (branded) and optionally applies them.
//   node scripts/auth-email-templates.mjs            -> writes supabase/email-templates/*.html
//   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/auth-email-templates.mjs --apply
// The token is a personal access token from https://supabase.com/dashboard/account/tokens
import { writeFileSync, mkdirSync } from "node:fs";

const REF = "wnkurxheoroadoviwuxn";
const SITE = "https://dbmart.ng";
const CONFIRM = (type, extra = "") => `${SITE}/api/auth/confirm?token_hash={{ .TokenHash }}&type=${type}${extra}`;

const FONT = "'Figtree','SF Pro Text',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
const HEAD = "'Bricolage Grotesque','Figtree','SF Pro Display',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif";
const IMPORT = "@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700;800&family=Figtree:wght@400;500;700&display=swap');";

// Apple-style: soft grey canvas, one big rounded card, app-icon logo, pill button, rounded code + note.
const shell = ({ preheader, heading, lead, button, href, showCode = true, codeNote = "Or type this code on the sign-in page:", foot }) => `<style>${IMPORT}</style>
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preheader}</div>
<div style="background:#F5F5F7;padding:32px 12px;font-family:${FONT}">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto">
    <tr><td align="center" style="padding:0 0 18px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td valign="middle" style="padding-right:10px"><img src="${SITE}/brand/logo-mark.png" alt="DBMart" width="44" height="44" style="display:block;width:44px;height:44px;border-radius:12px;border:0"></td>
        <td valign="middle" style="font-family:${HEAD};font-size:20px;font-weight:800;color:#1D1D1F">DBMart <span style="color:#D98E04">Nigeria</span></td>
      </tr></table>
    </td></tr>
    <tr><td style="background:#FFFFFF;border-radius:28px;overflow:hidden">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="padding:40px 36px 8px;text-align:center">
          <h1 style="margin:0;font-family:${HEAD};font-size:30px;line-height:1.2;font-weight:800;letter-spacing:-0.5px;color:#0C336E">${heading}</h1>
          <p style="margin:10px 0 0;font-size:17px;line-height:1.5;color:#6E6E73">${lead}</p>
        </td></tr>
        <tr><td style="padding:24px 36px 8px;text-align:center">
          <table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#F59E0B;border-radius:999px"><a href="${href}" style="display:inline-block;padding:15px 34px;font-size:16px;font-weight:700;color:#0C336E;text-decoration:none;border-radius:999px">${button}</a></td></tr></table>
          ${showCode ? `<p style="margin:28px 0 10px;font-size:14px;color:#6E6E73">${codeNote}</p>
          <div style="display:inline-block;background:#F5F5F7;border-radius:16px;padding:14px 26px;font-size:30px;font-weight:800;letter-spacing:9px;color:#0C336E">{{ .Token }}</div>
          <p style="margin:12px 0 0;font-size:12px;color:#86868B">The code and the button both expire soon. Use only one.</p>` : ""}
        </td></tr>
        <tr><td style="padding:22px 36px 8px"><div style="background:#F5F5F7;border-radius:18px;padding:16px 20px;font-size:14px;line-height:1.55;color:#424245">${foot}</div></td></tr>
        <tr><td style="padding:12px 36px 36px;font-size:14px;color:#6E6E73;text-align:center">The DBMart Nigeria Team</td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:22px 12px 0;text-align:center">
      <p style="margin:0;font-size:12px;line-height:1.7;color:#86868B">Need help? Visit <a href="${SITE}/contact" style="color:#06C">dbmart.ng/contact</a><br>DBMart Nigeria • Asaba, Delta State, Nigeria<br>© 2026 DBMart Nigeria</p>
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
