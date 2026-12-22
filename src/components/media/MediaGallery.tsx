"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import useEmblaCarousel from "embla-carousel-react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Play, X, ZoomIn } from "lucide-react";
import { useScrollLock } from "@/lib/useScrollLock";
import { shouldSkipOptimization } from "@/lib/media";

export type MediaItem = { type: "image" | "video"; url: string };

/* ───────────────────────── Zoomable image (pinch, double-tap, pan) ───────────────────────── */

function ZoomPane({
  src,
  alt,
  onZoomChange,
  onSwipeDown,
}: {
  src: string;
  alt: string;
  onZoomChange: (zoomed: boolean) => void;
  onSwipeDown: (progress: number, done: boolean) => void;
}) {
  const [t, setT] = useState({ s: 1, x: 0, y: 0 });
  const tRef = useRef(t);
  tRef.current = t;
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ dist: number; s: number; x: number; y: number; px: number; py: number } | null>(null);
  const lastTap = useRef(0);
  const swipe = useRef<{ y0: number; active: boolean } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const apply = (next: { s: number; x: number; y: number }) => {
    const s = Math.min(4, Math.max(1, next.s));
    const el = ref.current;
    const w = el?.clientWidth ?? 0;
    const h = el?.clientHeight ?? 0;
    const maxX = ((s - 1) * w) / 2;
    const maxY = ((s - 1) * h) / 2;
    const clamped = {
      s,
      x: s === 1 ? 0 : Math.max(-maxX, Math.min(maxX, next.x)),
      y: s === 1 ? 0 : Math.max(-maxY, Math.min(maxY, next.y)),
    };
    setT(clamped);
    onZoomChange(s > 1.02);
  };

  const dist = () => {
    const [a, b] = Array.from(pointers.current.values());
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const cur = tRef.current;
    if (pointers.current.size === 2) {
      start.current = { dist: dist(), s: cur.s, x: cur.x, y: cur.y, px: 0, py: 0 };
      swipe.current = null;
    } else {
      start.current = { dist: 0, s: cur.s, x: cur.x, y: cur.y, px: e.clientX, py: e.clientY };
      swipe.current = cur.s === 1 ? { y0: e.clientY, active: false } : null;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !start.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      apply({ s: start.current.s * (dist() / start.current.dist), x: tRef.current.x, y: tRef.current.y });
    } else if (tRef.current.s > 1) {
      apply({ s: tRef.current.s, x: start.current.x + (e.clientX - start.current.px), y: start.current.y + (e.clientY - start.current.py) });
    } else if (swipe.current) {
      const dy = e.clientY - swipe.current.y0;
      const dx = Math.abs(e.clientX - start.current.px);
      if (!swipe.current.active && dy > 12 && dy > dx * 1.5) swipe.current.active = true;
      if (swipe.current.active) onSwipeDown(Math.max(0, dy), false);
    }
  };

  const end = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (swipe.current?.active) {
      const dy = e.clientY - swipe.current.y0;
      onSwipeDown(Math.max(0, dy), true);
    }
    swipe.current = null;
    if (pointers.current.size === 0) {
      start.current = null;
      if (tRef.current.s < 1.05) apply({ s: 1, x: 0, y: 0 });
    } else if (pointers.current.size === 1) {
      const [p] = Array.from(pointers.current.values());
      start.current = { dist: 0, s: tRef.current.s, x: tRef.current.x, y: tRef.current.y, px: p.x, py: p.y };
    }
  };

  const onClick = (e: React.MouseEvent) => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      // double tap / double click: toggle zoom around the tapped point
      const rect = ref.current!.getBoundingClientRect();
      if (tRef.current.s > 1) apply({ s: 1, x: 0, y: 0 });
      else {
        const s = 2.5;
        const cx = e.clientX - (rect.left + rect.width / 2);
        const cy = e.clientY - (rect.top + rect.height / 2);
        apply({ s, x: -cx * (s - 1), y: -cy * (s - 1) });
      }
      lastTap.current = 0;
    } else lastTap.current = now;
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && Math.abs(e.deltaY) < 4) return;
    apply({ s: tRef.current.s * (e.deltaY < 0 ? 1.12 : 0.9), x: tRef.current.x, y: tRef.current.y });
  };

  return (
    <div
      ref={ref}
      className="flex h-full w-full items-center justify-center overflow-hidden"
      style={{ touchAction: "none" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onClick={onClick}
      onWheel={onWheel}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        draggable={false}
        className="max-h-full max-w-full select-none object-contain"
        style={{
          transform: `translate3d(${t.x}px, ${t.y}px, 0) scale(${t.s})`,
          transition: pointers.current.size ? "none" : "transform .25s cubic-bezier(.2,.8,.2,1)",
        }}
      />
    </div>
  );
}

/* ───────────────────────── Fullscreen viewer ───────────────────────── */

function Lightbox({ items, startIndex, onClose, title }: { items: MediaItem[]; startIndex: number; onClose: () => void; title: string }) {
  const zoomed = useRef(false);
  const [index, setIndex] = useState(startIndex);
  const [drag, setDrag] = useState(0);
  const [emblaRef, embla] = useEmblaCarousel({
    startIndex,
    loop: false,
    duration: 22,
    watchDrag: () => !zoomed.current,
  });
  const closeRef = useRef<HTMLButtonElement>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  useScrollLock(true);

  useEffect(() => {
    if (!embla) return;
    const onSelect = () => {
      setIndex(embla.selectedScrollSnap());
      videos.current.forEach((v) => v?.pause());
      zoomed.current = false;
    };
    embla.on("select", onSelect);
    return () => {
      embla.off("select", onSelect);
    };
  }, [embla]);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") embla?.scrollNext();
      if (e.key === "ArrowLeft") embla?.scrollPrev();
      if (e.key === "Tab") {
        e.preventDefault(); // keep focus inside the viewer
        closeRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [embla, onClose]);

  // Neighbour images are preloaded so swiping never shows a blank slide.
  useEffect(() => {
    [index - 1, index + 1].forEach((i) => {
      const it = items[i];
      if (it?.type === "image") new window.Image().src = it.url;
    });
  }, [index, items]);

  const onSwipeDown = useCallback(
    (dy: number, done: boolean) => {
      if (done) {
        if (dy > 110) onClose();
        else setDrag(0);
      } else setDrag(dy);
    },
    [onClose]
  );

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} media viewer`}
      className="fixed inset-0 z-[10000] flex flex-col"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      style={{ backgroundColor: `rgba(8,12,22,${Math.max(0.35, 0.96 - drag / 500)})` }}
    >
      <div className="flex items-center justify-between px-4 py-3 text-white" style={{ opacity: Math.max(0, 1 - drag / 150) }}>
        <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-medium tabular-nums">
          {index + 1} / {items.length}
        </span>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close viewer"
          className="press rounded-full bg-white/10 p-2.5 hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <motion.div
        className="min-h-0 flex-1"
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1 - Math.min(drag, 300) / 1500, opacity: 1, y: drag }}
        transition={drag ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 30 }}
      >
        <div ref={emblaRef} className="h-full overflow-hidden">
          <div className="flex h-full">
            {items.map((item, i) => (
              <div key={item.url} className="relative h-full min-w-0 flex-[0_0_100%] px-0 sm:px-12">
                {item.type === "image" ? (
                  <ZoomPane
                    src={item.url}
                    alt={`${title} photo ${i + 1}`}
                    onZoomChange={(z) => (zoomed.current = z)}
                    onSwipeDown={onSwipeDown}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <video
                      ref={(el) => {
                        videos.current[i] = el;
                      }}
                      src={item.url}
                      controls
                      playsInline
                      preload="metadata"
                      className="max-h-full max-w-full bg-black"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </motion.div>

      {items.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous"
            onClick={() => embla?.scrollPrev()}
            className="absolute left-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-3 text-white hover:bg-white/25 sm:block"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            aria-label="Next"
            onClick={() => embla?.scrollNext()}
            className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-3 text-white hover:bg-white/25 sm:block"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      )}

      <p className="px-4 pb-4 pt-2 text-center text-xs text-white/60" style={{ opacity: Math.max(0, 1 - drag / 150) }}>
        Pinch or double-tap to zoom · swipe down to close
      </p>
    </motion.div>
  );
}

/* ───────────────────────── Inline carousel ───────────────────────── */

export default function MediaGallery({
  items,
  title,
  badges,
}: {
  items: MediaItem[];
  title: string;
  badges?: React.ReactNode;
}) {
  const [emblaRef, embla] = useEmblaCarousel({ loop: false, duration: 24 });
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const moved = useRef(false);
  const thumbs = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!embla) return;
    const onSelect = () => setIndex(embla.selectedScrollSnap());
    // A drag must never count as a tap that opens the viewer.
    const onDown = () => (moved.current = false);
    const onScroll = () => (moved.current = true);
    embla.on("select", onSelect).on("pointerDown", onDown).on("scroll", onScroll);
    return () => {
      embla.off("select", onSelect).off("pointerDown", onDown).off("scroll", onScroll);
    };
  }, [embla]);

  useEffect(() => {
    const el = thumbs.current?.children[index] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [index]);

  const close = useCallback(() => {
    setOpen(null);
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="group relative overflow-hidden rounded-3xl border border-white/40 bg-gray-100 shadow-xl">
        <div ref={emblaRef} className="overflow-hidden">
          <div className="flex">
            {items.map((item, i) => (
              <button
                key={item.url}
                type="button"
                aria-label={`Open ${item.type} ${i + 1} of ${items.length} full screen`}
                onClick={() => {
                  if (!moved.current) setOpen(i);
                }}
                className="relative aspect-[4/3] min-w-0 flex-[0_0_100%] cursor-zoom-in"
              >
                {item.type === "image" ? (
                  <Image
                    src={item.url}
                    alt={`${title} photo ${i + 1}`}
                    fill
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    className="object-cover"
                    priority={i === 0}
                    unoptimized={shouldSkipOptimization(item.url)}
                    draggable={false}
                  />
                ) : (
                  <>
                    <video src={`${item.url}#t=0.1`} preload="metadata" muted playsInline className="absolute inset-0 h-full w-full bg-black object-cover" />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <span className="rounded-full bg-white/90 p-4 shadow-lg">
                        <Play className="h-7 w-7 fill-brand-navy text-brand-navy" />
                      </span>
                    </span>
                  </>
                )}
              </button>
            ))}
          </div>
        </div>

        {badges}

        <span className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white backdrop-blur">
          <ZoomIn className="h-3.5 w-3.5" /> Tap to enlarge
        </span>
        {items.length > 1 && (
          <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-black/55 px-3 py-1 text-xs font-medium tabular-nums text-white backdrop-blur">
            {index + 1} / {items.length}
          </span>
        )}

        {items.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous"
              onClick={() => embla?.scrollPrev()}
              disabled={index === 0}
              className="absolute left-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/90 p-2 opacity-0 shadow transition group-hover:opacity-100 disabled:hidden sm:block"
            >
              <ChevronLeft className="h-5 w-5 text-brand-navy" />
            </button>
            <button
              type="button"
              aria-label="Next"
              onClick={() => embla?.scrollNext()}
              disabled={index === items.length - 1}
              className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/90 p-2 opacity-0 shadow transition group-hover:opacity-100 disabled:hidden sm:block"
            >
              <ChevronRight className="h-5 w-5 text-brand-navy" />
            </button>
          </>
        )}
      </div>

      {items.length > 1 && (
        <div ref={thumbs} className="flex gap-2.5 overflow-x-auto pb-1" role="tablist" aria-label="Choose media">
          {items.map((item, i) => (
            <button
              key={item.url}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Show ${item.type} ${i + 1}`}
              onClick={() => embla?.scrollTo(i)}
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition sm:h-20 sm:w-20 ${
                i === index ? "border-brand-gold" : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              {item.type === "image" ? (
                <Image src={item.url} alt="" fill sizes="80px" className="object-cover" unoptimized={shouldSkipOptimization(item.url)} />
              ) : (
                <>
                  <video src={`${item.url}#t=0.1`} preload="metadata" muted playsInline className="h-full w-full bg-black object-cover" />
                  <Play className="absolute inset-0 m-auto h-5 w-5 fill-white text-white drop-shadow" />
                </>
              )}
            </button>
          ))}
        </div>
      )}

      <AnimatePresence>
        {open !== null && <Lightbox items={items} startIndex={open} onClose={close} title={title} />}
      </AnimatePresence>
    </div>
  );
}
