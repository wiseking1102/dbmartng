"use client";

import { useEffect, useRef, useState } from "react";
import { X, ArrowUpRight } from "lucide-react";

type Ad = {
  id: string;
  title: string;
  description: string | null;
  sponsor_name: string | null;
  cta_label: string;
  banner_url: string | null;
  mobile_banner_url: string | null;
  open_in_new_tab: boolean;
};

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

  const image = ad.banner_url;
  return (
    <aside
      ref={ref}
      aria-label="Sponsored"
      className={`relative overflow-hidden rounded-3xl border border-brand-navy/10 bg-white shadow-sm ${className}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <a
        key={ad.id}
        href={`/api/ads/${ad.id}/click`}
        target={ad.open_in_new_tab ? "_blank" : undefined}
        rel="sponsored noopener noreferrer"
        className="group flex flex-col sm:flex-row ad-fade"
      >
        {image && (
          <picture className="block sm:w-2/5 shrink-0 bg-gray-100">
            {ad.mobile_banner_url && <source media="(max-width: 639px)" srcSet={ad.mobile_banner_url} />}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="" loading="lazy" className="aspect-[16/9] sm:aspect-auto sm:h-full w-full object-cover" />
          </picture>
        )}
        <div className="flex flex-1 flex-col justify-center gap-2 p-5 sm:p-6">
          <p className="text-xs font-semibold text-brand-navy/60">
            Sponsored{ad.sponsor_name ? ` · ${ad.sponsor_name}` : ""}
          </p>
          <h3 className="font-display text-lg font-bold leading-snug text-brand-navy sm:text-xl">{ad.title}</h3>
          {ad.description && <p className="line-clamp-2 text-sm text-gray-600">{ad.description}</p>}
          <span className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-gold px-4 py-2 text-sm font-bold text-brand-navy transition group-hover:gap-2.5">
            {ad.cta_label || "Learn more"} <ArrowUpRight className="h-4 w-4" />
          </span>
        </div>
      </a>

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
