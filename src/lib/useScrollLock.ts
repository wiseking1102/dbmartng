"use client";

import { useEffect } from "react";

// Shared, ref-counted scroll lock so stacked dialogs can never leave the page stuck.
let locks = 0;
let saved = "";

export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    if (locks === 0) {
      saved = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    locks += 1;
    return () => {
      locks = Math.max(0, locks - 1);
      if (locks === 0) document.body.style.overflow = saved;
    };
  }, [active]);
}
