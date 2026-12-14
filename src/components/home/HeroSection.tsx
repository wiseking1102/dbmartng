"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, Pause, Play } from "lucide-react";

type Category = { name: string; slug: string };

export default function HeroSection({ categories }: { categories: Category[] }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    v.play().catch(() => setPlaying(false));
  }, []);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  return (
    <section className="relative isolate flex min-h-[100svh] flex-col justify-end overflow-hidden bg-brand-ink text-white">
      <video
        ref={video}
        muted
        loop
        playsInline
        preload="metadata"
        poster="/hero-poster.jpg"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        aria-hidden="true"
        className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
      >
        <source src="/hero-bg.mp4" type="video/mp4" />
      </video>
      <div aria-hidden="true" className="hero-shade absolute inset-0 -z-10" />

      <div className="hero-rise mx-auto w-full max-w-7xl px-4 pb-10 pt-28 sm:px-6 sm:pb-14 lg:px-8">
        <h1 className="max-w-4xl font-display text-[clamp(2.75rem,8vw,6.5rem)] font-extrabold leading-[0.95]">
          Every shop in Nigeria, one search away.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-slate-200 sm:text-xl">
          Find verified sellers and service providers, then call or WhatsApp them directly. No middleman.
        </p>

        <form action="/browse" role="search" className="mt-8 flex max-w-3xl flex-col gap-2 rounded-3xl bg-white p-2 shadow-2xl shadow-black/30 sm:flex-row sm:rounded-full">
          <label htmlFor="hero-q" className="sr-only">What are you looking for?</label>
          <input
            id="hero-q"
            name="q"
            placeholder="Try wigs, plumber or jollof rice"
            className="h-12 min-w-0 flex-1 rounded-full bg-transparent px-5 text-base text-brand-ink placeholder:text-slate-500"
          />
          {categories.length > 0 && (
            <>
              <label htmlFor="hero-cat" className="sr-only">Category</label>
              <select id="hero-cat" name="category" className="h-12 rounded-full border-slate-200 bg-transparent px-4 text-sm font-semibold text-brand-ink sm:max-w-52 sm:border-l sm:rounded-l-none">
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </>
          )}
          <button className="btn-gold h-12 px-7">
            <Search className="h-5 w-5" /> Search
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between gap-4 pr-16">
          <Link href="/auth?type=vendor" className="font-semibold text-brand-gold underline underline-offset-4 hover:text-white">
            Selling something? List your business free
          </Link>
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? "Pause background video" : "Play background video"}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/40 bg-black/30 hover:bg-black/60"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </section>
  );
}
