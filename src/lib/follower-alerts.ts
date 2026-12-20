import { createAdminClient } from "@/lib/supabase/admin";
import { notify } from "@/lib/notify";

const MAX_FOLLOWERS = 200;
const FRESH_DAYS = 7;
const MIN_HOURS_BETWEEN_ALERTS = 24;

/**
 * Tell buyers who saved a vendor when that vendor has a NEW listing live.
 * Best practice (frequency capping): only for newly created listings, and a buyer gets
 * at most one such alert per 24 hours, so a vendor posting ten items sends one alert.
 * Never throws.
 */
export async function alertVendorFollowers(opts: {
  vendorId: string;
  vendorName: string;
  listingId: string;
  listingSlug?: string | null;
  listingTitle: string;
  listingCreatedAt?: string | null;
}): Promise<void> {
  try {
    const created = opts.listingCreatedAt ? new Date(opts.listingCreatedAt).getTime() : Date.now();
    if (Date.now() - created > FRESH_DAYS * 86400_000) return; // an old listing re-approved after an edit

    const db = createAdminClient() as any;
    const { data: follows } = await db.from("favorites").select("buyer_id").eq("vendor_id", opts.vendorId).limit(MAX_FOLLOWERS);
    const buyerIds: string[] = (follows ?? []).map((f: any) => f.buyer_id).filter(Boolean);
    if (!buyerIds.length) return;

    const since = new Date(Date.now() - MIN_HOURS_BETWEEN_ALERTS * 3600_000).toISOString();
    const { data: recent } = await db
      .from("notifications").select("user_id").eq("type", "new_from_vendor").in("user_id", buyerIds).gte("created_at", since);
    const skip = new Set((recent ?? []).map((r: any) => r.user_id));

    const url = opts.listingSlug ? `/listings/${opts.listingSlug}` : "/browse";
    const targets = buyerIds.filter((id) => !skip.has(id));
    for (let i = 0; i < targets.length; i += 10) {
      await Promise.all(
        targets.slice(i, i + 10).map((userId) =>
          notify({
            userId,
            type: "new_from_vendor",
            title: `New from ${opts.vendorName}`,
            body: `${opts.vendorName} just listed "${opts.listingTitle}".`,
            url,
            ctaLabel: "See it now",
            subtitle: "A vendor you saved has something new",
          })
        )
      );
    }
  } catch (err) {
    console.error("[follower-alerts] failed:", err);
  }
}
