/** Official DBMartNG social profiles. Tracking params (mibextid, knvt) removed. */
export const SOCIALS = [
  {
    key: "whatsapp",
    label: "WhatsApp Channel",
    handle: "DBMartNG updates",
    url: "https://whatsapp.com/channel/0029Vb9vluV1NCrVwKhaQL2g",
    cta: "Join channel",
    pitch: "New listings and deals, straight to your phone.",
    color: "#25D366",
  },
  {
    key: "instagram",
    label: "Instagram",
    handle: "@dbmart.ng",
    url: "https://www.instagram.com/dbmart.ng",
    cta: "Follow",
    pitch: "Featured vendors and fresh finds.",
    color: "#E1306C",
  },
  {
    key: "tiktok",
    label: "TikTok",
    handle: "@dbmart.ng",
    url: "https://www.tiktok.com/@dbmart.ng",
    cta: "Follow",
    pitch: "Short videos from Nigerian businesses.",
    color: "#111111",
  },
  {
    key: "facebook",
    label: "Facebook",
    handle: "DBMartNG",
    url: "https://www.facebook.com/dbmart.ng",
    cta: "Like page",
    pitch: "Community news and vendor stories.",
    color: "#1877F2",
  },
] as const;

export type SocialKey = (typeof SOCIALS)[number]["key"];
export const SOCIAL_URLS: string[] = SOCIALS.map((s) => s.url);
