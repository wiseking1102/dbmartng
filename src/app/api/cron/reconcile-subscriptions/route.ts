import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notify } from "@/lib/notify";
import { sendVendorReminders } from "@/lib/reminders";

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const adminClient = createAdminClient();

    /*
     * Expiry sweep: any active Pro subscription whose period has
     * ended must lose Pro privileges even if Paystack reconciliation
     * never runs (e.g. manual/OPay approvals have no Paystack code).
     */
    const nowIso = new Date().toISOString();

    const { data: expiredRaw, error: expiredError } = await adminClient
      .from("subscriptions")
      .select("id, user_id, vendor_id, current_period_end")
      .eq("status", "active")
      .eq("tier", "pro")
      .lt("current_period_end", nowIso);

    const expiredSubs =
      (expiredRaw as unknown as
        | { id: string; user_id: string; vendor_id: string; current_period_end: string }[]
        | null) || null;

    if (expiredError) {
      console.error("Expired subscription fetch error:", expiredError);
    } else if (expiredSubs && expiredSubs.length > 0) {
      for (const sub of expiredSubs) {
        await adminClient
          .from("subscriptions")
          .update({ status: "cancelled" } as never)
          .eq("id", sub.id);

        await adminClient
          .from("vendor_profiles")
          .update({ subscription_status: "free" } as never)
          .eq("user_id", sub.user_id);

        await notify({
          userId: sub.user_id,
          type: "pro_expired",
          title: "Your Pro plan has ended",
          body: "Your Pro plan expired and your account moved to the free plan. Renew any time to get your Pro features back.",
          url: "/dashboard/vendor/billing",
          ctaLabel: "Renew Pro",
          tone: "alert",
        });

        await adminClient.from("system_alerts").insert({
          source: "subscription_expiry_cron",
          error_detail: `Pro subscription expired for vendor ${sub.vendor_id} (user ${sub.user_id}) — period ended ${sub.current_period_end}`,
          severity: "info",
        } as never);
      }

      console.log(`Expired ${expiredSubs.length} Pro subscription(s).`);
    }

    try {
      const sent = await sendVendorReminders();
      if (sent.trial || sent.pro) console.log("Vendor reminders sent:", sent);
    } catch (e) {
      console.error("Vendor reminders failed:", e);
    }

    interface SubItem {
      id: string;
      user_id: string;
      vendor_id: string;
      paystack_subscription_code: string | null;
      status: string;
    }

    const { data: rawSubs, error } = await adminClient
      .from("subscriptions")
      .select("id, user_id, vendor_id, paystack_subscription_code, status")
      .eq("status", "active");

    const subs = (rawSubs as unknown as SubItem[]) || null;

    if (error) {
      console.error("Subscription fetch error for reconciliation:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY;
    let reconciledCount = 0;
    let mismatchCount = 0;

    if (paystackSecretKey && subs) {
      for (const sub of subs) {
        if (!sub.paystack_subscription_code) continue;

        try {
          const res = await fetch(
            `https://api.paystack.co/subscription/${sub.paystack_subscription_code}`,
            {
              headers: {
                Authorization: `Bearer ${paystackSecretKey}`,
              },
            }
          );

          if (res.ok) {
            const paystackData = await res.json();
            const remoteStatus = paystackData.data?.status;

            if (remoteStatus && remoteStatus !== "active" && remoteStatus !== "complete") {
              mismatchCount++;
              // Update local database status
              await adminClient
                .from("subscriptions")
                .update({ status: "cancelled" } as never)
                .eq("id", sub.id);

              await adminClient
                .from("vendor_profiles")
                .update({ subscription_status: "free" } as never)
                .eq("user_id", sub.user_id);

              // Log system alert
              await adminClient.from("system_alerts").insert({
                source: "reconciliation_cron",
                error_detail: `Reconciliation mismatch resolved for vendor ${sub.vendor_id}: Paystack status was ${remoteStatus}`,
                severity: "warning",
              } as never);
            } else {
              reconciledCount++;
            }
          }
        } catch (err) {
          console.error(`Reconciliation error for sub ${sub.id}:`, err);
        }
      }
    }

    // End expired spotlight (sponsored) placements
    await (adminClient as any)
      .from("vendor_profiles")
      .update({ is_sponsored: false })
      .eq("is_sponsored", true)
      .lt("sponsored_until", new Date().toISOString());

    // End expired promoted listings
    await (adminClient as any)
      .from("listings")
      .update({ is_promoted: false })
      .eq("is_promoted", true)
      .lt("promoted_until", new Date().toISOString());

    return NextResponse.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      checked: subs?.length ?? 0,
      reconciled: reconciledCount,
      mismatchesResolved: mismatchCount,
    });
  } catch (err) {
    console.error("Reconciliation job error:", err);
    return NextResponse.json({ error: "Reconciliation failed" }, { status: 500 });
  }
}
