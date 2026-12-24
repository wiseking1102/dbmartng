import { setVapidDetails, sendNotification } from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";

let ready = false;
function init(): boolean {
  if (ready) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  setVapidDetails("mailto:support@dbmart.ng", pub, priv);
  ready = true;
  return true;
}

/** Send a phone/desktop push to every device a user enabled. Never throws; prunes dead devices. */
export async function sendPushToUser(
  userId: string,
  msg: { title: string; body: string; url?: string; tag?: string }
): Promise<void> {
  try {
    if (!init()) return;
    const db = createAdminClient() as any;
    const { data } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
    const payload = JSON.stringify({ title: msg.title, body: msg.body.slice(0, 180), url: msg.url || "/", tag: msg.tag });
    await Promise.all(
      ((data as { id: string; endpoint: string; p256dh: string; auth: string }[]) || []).map(async (sub) => {
        try {
          await sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            payload,
            { TTL: 86400, urgency: "high" }
          );
        } catch (err: any) {
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await db.from("push_subscriptions").delete().eq("id", sub.id);
          }
        }
      })
    );
  } catch (err) {
    console.error("[push] failed:", err);
  }
}
