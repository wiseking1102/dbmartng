"use client";

import { useEffect } from "react";

// Shared, ref-counted scroll lock so stacked dialogs can never leave the page stuck.
// While a full-screen overlay holds the lock, the mobile tab bar hides itself
// (body[data-overlay]) so it never floats over a dialog, chat or notification panel.
let locks = 0;
let navLocks = 0;
let saved = "";

export function useScrollLock(active: boolean, hideNav = true) {
  useEffect(() => {
    if (!active) return;
    if (locks === 0) {
      saved = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    locks += 1;
    if (hideNav) {
      navLocks += 1;
      document.body.setAttribute("data-overlay", "");
    }
    return () => {
      locks = Math.max(0, locks - 1);
      if (locks === 0) document.body.style.overflow = saved;
      if (hideNav) {
        navLocks = Math.max(0, navLocks - 1);
        if (navLocks === 0) document.body.removeAttribute("data-overlay");
      }
    };
  }, [active, hideNav]);
}
