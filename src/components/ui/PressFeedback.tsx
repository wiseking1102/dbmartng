"use client";

import { useEffect } from "react";

/** Aims the press ripple at the touch point and gives phones a tiny tap buzz. */
export default function PressFeedback() {
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(".press, .btn-gold");
      if (!el || (el as HTMLButtonElement).disabled) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--x", `${e.clientX - r.left}px`);
      el.style.setProperty("--y", `${e.clientY - r.top}px`);
      if (e.pointerType === "touch" && "vibrate" in navigator) navigator.vibrate(6);
    };
    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);
  return null;
}
