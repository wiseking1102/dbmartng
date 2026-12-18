import { createAdminClient } from "@/lib/supabase/admin";
import { notify } from "@/lib/notify";

const DAY = 24 * 60 * 60 * 1000;

/** True if this user already got a notification of this type in the last `days` days. */
async function alreadyTold(db: any, userId: string, type: string, days: number) {
  const { data } = await db
    .from("notifications").select("id").eq("user_id", userId).eq("type", type)
    .gte("created_at", new Date(Date.now() - days * DAY).toISOString()).limit(1);
  return !!data?.length;
}

/**
 * Daily reminders (called from the reconcile-subscriptions cron so no extra cron slot is needed):
 *  - free trial ends within 3 days
 *  - Pro plan ends within 3 days
 * Each vendor is reminded at most once every 4 days per type.
 */
export async function sendVendorReminders(): Promise<{ trial: number; pro: number }> {
  const db = createAdminClient() as any;
  const now = new Date();
  const soon = new Date(now.getTime() + 3 * DAY).toISOString();
  let trial = 0;
  let pro = 0;

  const { data: trials } = await db
    .from("vendor_profiles").select("user_id, business_name, trial_ends_at")
    .eq("subscription_status", "trial").gt("trial_ends_at", now.toISOString()).lte("trial_ends_at", soon).limit(200);
  for (const v of (trials as any[]) || []) {
    if (!v.user_id || (await alreadyTold(db, v.user_id, "trial_ending", 4))) continue;
    const left = Math.max(1, Math.ceil((Date.parse(v.trial_ends_at) - now.getTime()) / DAY));
    await notify({
      userId: v.user_id, type: "trial_ending",
      title: `Your free trial ends in ${left} day${left > 1 ? "s" : ""}`,
      body: `${v.business_name}'s full-access trial is almost over. Upgrade to Pro to keep unlimited listings, analytics and messaging, or continue on the free plan.`,
      url: "/dashboard/vendor/subscription", ctaLabel: "Choose a plan",
    });
    trial++;
  }

  const { data: subs } = await db
    .from("subscriptions").select("user_id, current_period_end")
    .eq("status", "active").eq("tier", "pro").gt("current_period_end", now.toISOString()).lte("current_period_end", soon).limit(200);
  for (const s of (subs as any[]) || []) {
    if (!s.user_id || (await alreadyTold(db, s.user_id, "pro_ending", 4))) continue;
    await notify({
      userId: s.user_id, type: "pro_ending",
      title: "Your Pro plan ends soon",
      body: `Your Pro plan ends on ${new Date(s.current_period_end).toLocaleDateString("en-NG")}. Renew to keep your Pro features without a gap.`,
      url: "/dashboard/vendor/billing", ctaLabel: "Renew Pro",
    });
    pro++;
  }
  return { trial, pro };
}
