"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoreHorizontal, X, type LucideIcon } from "lucide-react";
import { useScrollLock } from "@/lib/useScrollLock";

export type TabItem = { href: string; label: string; icon: LucideIcon };

/**
 * Mobile-only floating "liquid glass" tab bar: frosted translucent pill, a glass
 * indicator that glides between tabs with a springy ease, and a "More" sheet for
 * the remaining pages. Hidden from md and up (desktop keeps its normal layout).
 */
export default function GlassTabBar({ tabs, more }: { tabs: TabItem[]; more: TabItem[] }) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [sheet, setSheet] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => setSheet(false), [pathname]);

  // Hide while the on-screen keyboard is up (typing in a field).
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) &&
      !["checkbox", "radio", "button", "submit", "range", "file"].includes((t as HTMLInputElement).type);
    const on = (e: FocusEvent) => isField(e.target) && setTyping(true);
    const off = () => setTyping(false);
    document.addEventListener("focusin", on);
    document.addEventListener("focusout", off);
    return () => {
      document.removeEventListener("focusin", on);
      document.removeEventListener("focusout", off);
    };
  }, []);
  useScrollLock(sheet, false);

  const isActive = (href: string, exact = false) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");

  // Home (first tab) only matches exactly; "More" is active when a sheet page is open.
  const activeIndex = (() => {
    const i = tabs.findIndex((t, idx) => isActive(t.href, idx === 0));
    if (i >= 0) return i;
    return more.some((m) => isActive(m.href)) ? tabs.length : -1;
  })();
  const count = tabs.length + 1;

  // Full-screen working pages (chat threads, new-listing form) get the whole screen.
  const hiddenRoute = /\/messages(\/|$)|\/listings\/new(\/|$)|\/edit(\/|$)/.test(pathname);
  if (!mounted || hiddenRoute) return null;

  return createPortal(
    <div className={`md:hidden ${typing ? "hidden" : ""}`}>
      {sheet && (
        <div className="fixed inset-0 z-[60]" onClick={() => setSheet(false)}>
          <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px]" />
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-sheet absolute inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] max-h-[65vh] overflow-y-auto overscroll-contain rounded-[28px] p-3"
          >
            <div className="flex items-center justify-between px-2 pb-2 pt-1">
              <span className="text-sm font-semibold text-gray-900">More</span>
              <button aria-label="Close" onClick={() => setSheet(false)} className="press rounded-full p-1.5 text-gray-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {more.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className={`press flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-center text-[11px] font-medium ${
                    isActive(href) ? "bg-white/70 text-brand-ink shadow-sm" : "text-gray-700"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Dashboard"
        className="glass-bar fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-[61] h-16 rounded-full p-1.5"
      >
        <div className="relative flex h-full">
          {activeIndex >= 0 && (
            <span
              aria-hidden
              className="glass-pill absolute inset-y-0 left-0 rounded-full"
              style={{ width: `${100 / count}%`, transform: `translateX(${activeIndex * 100}%)` }}
            />
          )}
          {tabs.map(({ href, label, icon: Icon }, i) => (
            <Link
              key={href}
              href={href}
              aria-current={activeIndex === i ? "page" : undefined}
              className={`relative z-10 flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                activeIndex === i ? "text-brand-ink" : "text-gray-600"
              }`}
            >
              <Icon className="h-[22px] w-[22px]" strokeWidth={activeIndex === i ? 2.4 : 1.9} />
              {label}
            </Link>
          ))}
          <button
            type="button"
            onClick={() => setSheet((v) => !v)}
            aria-expanded={sheet}
            className={`relative z-10 flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              activeIndex === tabs.length ? "text-brand-ink" : "text-gray-600"
            }`}
          >
            <MoreHorizontal className="h-[22px] w-[22px]" />
            More
          </button>
        </div>
      </nav>
    </div>,
    document.body
  );
}
