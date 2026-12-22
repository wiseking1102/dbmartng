"use client";

import { useEffect, useRef, useState } from "react";
import { X, ArrowUpRight, Play, Pause } from "lucide-react";

export type Ad = {
  id: string;
  title: string;
  description: string | null;
  sponsor_name: string | null;
  cta_label: string;
  banner_url: string | null;
  mobile_banner_url: string | null;
  media_urls?: string[] | null;
  open_in_new_tab: boolean;
};

const VIDEO_RE = /\.(mp4|webm|mov|m4v)(\?|#|$)/i;
const IMAGE_MS = 4500;
const VIDEO_MAX_MS = 12000; // motion never runs longer than ~15s per slide (ad industry and WCAG guidance)

/** Photos, GIFs (loop natively) and muted looping videos in one auto-advancing, pausable slideshow. */
export function AdMedia({ ad }: { ad: Ad }) {
  const items = (ad.media_urls?.length ? ad.media_urls : ad.banner_url ? [ad.banner_url] : []).slice(0, 7);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useRef(false);
  const vid = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced.current) setPaused(true);
  }, []);

  const current = items.length ? items[i % items.length] : null;
  const isVideo = !!current && VIDEO_RE.test(current);

  useEffect(() => {
    if (items.length < 2 || paused) return;
    const t = setTimeout(() => setI((n) => (n + 1) % items.length), isVideo ? VIDEO_MAX_MS : IMAGE_MS);
    return () => clearTimeout(t);
  }, [i, items.length, paused, isVideo]);

  useEffect(() => {
    const v = vid.current;
    if (!v) return;
    if (paused) v.pause();
    else v.play().catch(() => {});
  }, [paused, current]);

  if (!current) return null;
  const animated = items.length > 1 || isVideo || /\.gif(\?|#|$)/i.test(current);

  return (
    <div className="relative aspect-[16/9] w-full overflow-hidden bg-gray-100 sm:aspect-auto sm:h-full sm:min-h-[200px]">
      {isVideo ? (
        <video
          key={current}
          ref={vid}
          src={current}
          muted
          loop={items.length < 2}
          playsInline
          autoPlay={!paused}
          preload="metadata"
          className="absolute inset-0 h-full w-full object-cover ad-fade"
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={current} src={i === 0 && ad.mobile_banner_url && typeof window !== "undefined" && window.innerWidth < 640 ? ad.mobile_banner_url : current} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover ad-fade" />
      )}
      {items.length > 1 && (
        <div className="absolute bottom-2 left-3 flex gap-1.5" aria-hidden>
          {items.map((_, n) => (
            <span key={n} className={`h-1.5 rounded-full transition-all ${n === i % items.length ? "w-5 bg-white" : "w-1.5 bg-white/60"}`} />
          ))}
        </div>
      )}
      {animated && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setPaused((p) => !p);
          }}
          aria-label={paused ? "Play ad animation" : "Pause ad animation"}
          className="absolute bottom-2 right-2 rounded-full bg-black/55 p-1.5 text-white"
        >
          {paused ? <Play className="h-3.5 w-3.5 fill-white" /> : <Pause className="h-3.5 w-3.5 fill-white" />}
        </button>
      )}
    </div>
  );
}

/** The card itself. Used by the live slot and by the admin preview. */
export function AdCard({ ad, href, newTab = true }: { ad: Ad; href: string; newTab?: boolean }) {
  return (
    <a
      href={href}
      target={newTab ? "_blank" : undefined}
      rel="sponsored noopener noreferrer"
      className="group flex flex-col sm:flex-row"
    >
      {(ad.media_urls?.length || ad.banner_url) && (
        <div className="sm:w-2/5 shrink-0">
          <AdMedia ad={ad} />
        </div>
      )}
      <div className="flex flex-1 flex-col justify-center gap-2 p-5 sm:p-6">
        <p className="text-xs font-semibold text-brand-navy/60">Sponsored{ad.sponsor_name ? ` · ${ad.sponsor_name}` : ""}</p>
        <h3 className="font-display text-lg font-bold leading-snug text-brand-navy sm:text-xl">{ad.title || "Your ad title"}</h3>
        {ad.description && <p className="line-clamp-2 text-sm text-gray-600">{ad.description}</p>}
        <span className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-gold px-4 py-2 text-sm font-bold text-brand-navy transition group-hover:gap-2.5">
          {ad.cta_label || "Learn more"} <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>
    </a>
  );
}

const DISMISS_PREFIX = "dbmart-ad-dismissed-";
const SEEN_PREFIX = "dbmart-ad-seen-";

/**
 * A clearly labelled "Sponsored" slot. Shows nothing when there is no active ad.
 * Best practice applied: visible label, relevance (category targeting is enforced by the API),
 * impression counted only when actually on screen (once per session), visitor can dismiss
 * (frequency cap), reserved height so the page never jumps, and rel="sponsored" on the link.
 */
export default function AdSlot({
  placement,
  categoryId,
  className = "",
}: {
  placement: "home" | "browse" | "listing" | "category";
  categoryId?: string;
  className?: string;
}) {
  const [ads, setAds] = useState<Ad[]>([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = new URLSearchParams({ placement });
    if (categoryId) q.set("category", categoryId);
    let cancelled = false;
    fetch(`/api/ads?${q}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        const list: Ad[] = (d.data ?? []).filter((a: Ad) => {
          try {
            return !sessionStorage.getItem(DISMISS_PREFIX + a.id);
          } catch {
            return true;
          }
        });
        setAds(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [placement, categoryId]);

  // Rotate when there is more than one ad.
  useEffect(() => {
    if (ads.length < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % ads.length), 6000);
    return () => clearInterval(t);
  }, [ads.length, paused]);

  const ad = ads.length ? ads[index % ads.length] : null;

  // Count an impression once the ad is at least half visible.
  useEffect(() => {
    if (!ad || !ref.current) return;
    const key = SEEN_PREFIX + ad.id;
    try {
      if (sessionStorage.getItem(key)) return;
    } catch {}
    const obs = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        try {
          sessionStorage.setItem(key, "1");
        } catch {}
        fetch("/api/ads/event", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: ad.id, event: "impression" }),
          keepalive: true,
        }).catch(() => {});
        obs.disconnect();
      },
      { threshold: 0.5 }
    );
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [ad]);

  if (!ad) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_PREFIX + ad.id, "1");
    } catch {}
    const rest = ads.filter((a) => a.id !== ad.id);
    setAds(rest);
    setIndex(0);
  };

  return (
    <aside
      ref={ref}
      aria-label="Sponsored"
      className={`relative overflow-hidden rounded-3xl border border-brand-navy/10 bg-white shadow-sm ${className}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <AdCard key={ad.id} ad={ad} href={`/api/ads/${ad.id}/click`} newTab={ad.open_in_new_tab} />

      <button
        type="button"
        onClick={dismiss}
        aria-label="Hide this ad"
        className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 text-gray-600 shadow"
      >
        <X className="h-4 w-4" />
      </button>

      {ads.length > 1 && (
        <div className="absolute bottom-2 right-3 flex gap-1.5" aria-hidden>
          {ads.map((a, i) => (
            <span key={a.id} className={`h-1.5 rounded-full transition-all ${i === index % ads.length ? "w-5 bg-brand-navy" : "w-1.5 bg-brand-navy/30"}`} />
          ))}
        </div>
      )}
    </aside>
  );
}
