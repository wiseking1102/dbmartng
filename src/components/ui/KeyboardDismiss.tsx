"use client";

import { useEffect } from "react";

/**
 * Phones keep the on-screen keyboard open while you scroll, which covers the page.
 * Like native apps, dragging a finger over the page (outside the field being typed in)
 * puts the keyboard away.
 */
export default function KeyboardDismiss() {
  useEffect(() => {
    let startY = 0;
    let startX = 0;
    const onStart = (e: TouchEvent) => {
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
    };
    const onMove = (e: TouchEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      const t = e.touches[0];
      if (Math.abs(t.clientY - startY) < 14 && Math.abs(t.clientX - startX) < 14) return;
      if (el.contains(e.target as Node)) return; // scrolling inside a long textarea
      el.blur();
    };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
    };
  }, []);
  return null;
}
