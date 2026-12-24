import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser } from "@/lib/push";
import { sendEmail, layout, esc } from "@/lib/email";

interface NotifyInput {
  userId?: string | null;
  /** Used when there is no account (e.g. a job applicant). */
  email?: string | null;
  type: string;
  title: string;
  body: string;
  /** In-app path the notification and email button open, e.g. /dashboard/vendor. */
  url?: string;
  ctaLabel?: string;
  /** Skip the in-app notification (email only). */
  emailOnly?: boolean;
  tone?: "default" | "alert";
  /** Short line under the email heading. */
  subtitle?: string;
  /** Grey call-out box at the bottom of the email (HTML allowed, escape input yourself). */
  note?: string;
}

/**
 * One call = in-app notification + email. Never throws: a failed email must not
 * break the admin action that triggered it.
 */
export async function notify(n: NotifyInput): Promise<void> {
  try {
    const db = createAdminClient() as any;
    let email = n.email || null;

    if (n.userId) {
      if (!n.emailOnly) {
        await db.from("notifications").insert({
          user_id: n.userId, type: n.type, title: n.title, body: n.body, payload: n.url ? { url: n.url } : {},
        });
      }
      // Phone/desktop push (no-op if the user never enabled it). Not tied to email success.
      await sendPushToUser(n.userId, { title: n.title, body: n.body, url: n.url, tag: n.type });
      if (!email) {
        const { data } = await db.from("users").select("email").eq("id", n.userId).maybeSingle();
        email = data?.email || null;
      }
    }

    if (email) {
      await sendEmail({
        to: email,
        subject: n.title,
        html: layout({
          title: n.title,
          tone: n.tone,
          subtitle: n.subtitle,
          note: n.note,
          body: `<p style="margin:0">${esc(n.body).replace(/\n/g, "<br>")}</p>`,
          cta: n.url ? { label: n.ctaLabel || "Open DBMart", path: n.url } : undefined,
        }),
      });
    }
  } catch (err) {
    console.error("[notify] failed:", err);
  }
}

/** Notify every active admin and sub-admin (in-app + email). */
export async function notifyAdmins(n: Omit<NotifyInput, "userId" | "email">): Promise<void> {
  try {
    const db = createAdminClient() as any;
    const { data: admins } = await db.from("users").select("id").in("role", ["admin", "sub_admin"]);
    let ids: string[] = ((admins as { id: string }[]) || []).map((a) => a.id);
    // Sub-admins who were revoked or never activated shouldn't be emailed.
    const { data: subs } = await db.from("sub_admins").select("user_id, status");
    const inactive = new Set(((subs as { user_id: string; status: string }[]) || []).filter((s) => s.status !== "active").map((s) => s.user_id));
    ids = ids.filter((id) => !inactive.has(id));
    for (const id of ids) await notify({ ...n, userId: id });
  } catch (err) {
    console.error("[notifyAdmins] failed:", err);
  }
}
