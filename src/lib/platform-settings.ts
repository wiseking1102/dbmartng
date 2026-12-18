import { createAdminClient } from "@/lib/supabase/admin";

// Single source of truth for admin-controlled settings. Server-only.
// Values saved in Admin > Platform Settings are read here, so changes take effect
// within seconds everywhere (pricing page, checkout, listing limits, promotions).

export const DEFAULTS = {
  pro_subscription_price: 5000,
  free_tier_listing_limit: 5,
  ad_base_price: 5000,
} as const;

type Row = { key: string; value: Record<string, unknown> | null };
let cache: { at: number; rows: Map<string, Record<string, unknown>> } | null = null;
const TTL_MS = 10_000;

async function load(): Promise<Map<string, Record<string, unknown>>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.rows;
  const rows = new Map<string, Record<string, unknown>>();
  try {
    const { data } = await (createAdminClient() as any).from("platform_settings").select("key, value");
    for (const r of (data as Row[] | null) ?? []) if (r.value) rows.set(r.key, r.value);
  } catch (e) {
    console.error("[platform-settings] load failed, using defaults", e);
    if (cache) return cache.rows;
  }
  cache = { at: Date.now(), rows };
  return rows;
}

export function clearSettingsCache() {
  cache = null;
}

async function num(key: string, field: string, fallback: number, min = 0): Promise<number> {
  const v = (await load()).get(key)?.[field];
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n >= min ? n : fallback;
}

export const getProPrice = () => num("pro_subscription_price", "amount", DEFAULTS.pro_subscription_price, 1);
export const getFreeListingLimit = () => num("free_tier_listing_limit", "limit", DEFAULTS.free_tier_listing_limit, 0);
export const getAdBasePrice = () => num("ad_base_price", "amount", DEFAULTS.ad_base_price, 1);

/** Featured = base, sponsored = 2x, banner = 5x (matches the original 5k/10k/25k). */
export async function getPromoPrices(): Promise<Record<string, number>> {
  const base = await getAdBasePrice();
  return { featured: base, sponsored: base * 2, banner: base * 5 };
}
