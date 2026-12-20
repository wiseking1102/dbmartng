/** Helpers for vendor-supplied media links (images and videos hosted on imgg.fr or elsewhere). */

export const IMGG_URL = "https://imgg.fr";

/** Only plain https links, trimmed, de-duplicated and capped. */
export function normalizeMediaUrls(input: unknown, max: number): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const raw of input) {
    if (typeof raw !== "string") continue;
    const url = raw.trim();
    if (!url || url.length > 2000) continue;
    try {
      const u = new URL(url);
      if (u.protocol !== "https:") continue;
    } catch {
      continue;
    }
    if (!out.includes(url)) out.push(url);
    if (out.length >= max) break;
  }
  return out;
}

export function isImggUrl(value: string): boolean {
  try {
    const h = new URL(value.trim()).hostname.toLowerCase();
    return h === "imgg.fr" || h.endsWith(".imgg.fr");
  } catch {
    return false;
  }
}

const OPTIMIZED_HOSTS = ["wnkurxheoroadoviwuxn.supabase.co", "lh3.googleusercontent.com", "avatars.githubusercontent.com", "images.unsplash.com"];

/** next/image only optimises hosts listed in next.config; everything else must be rendered unoptimised. */
export function shouldSkipOptimization(url: string): boolean {
  try {
    return !OPTIMIZED_HOSTS.includes(new URL(url).hostname);
  } catch {
    return true;
  }
}

const VIDEO_EXT = /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i;
export function looksLikeVideo(url: string): boolean {
  return VIDEO_EXT.test(url);
}
