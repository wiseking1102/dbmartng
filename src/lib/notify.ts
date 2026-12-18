import { createAdminClient } from "@/lib/supabase/admin";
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
          body: `<p style="margin:0">${esc(n.body).replace(/\n/g, "<br>")}</p>`,
          cta: n.url ? { label: n.ctaLabel || "Open DBMart", path: n.url } : undefined,
        }),
      });
    }
  } catch (err) {
    console.error("[notify] failed:", err);
  }
}
