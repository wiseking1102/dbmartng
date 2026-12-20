"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const DISMISS_KEY = "dbmart-install-dismissed";
const VISITS_KEY = "dbmart-visits";
const DISMISS_DAYS = 14;
const MIN_VISITS = 2; // never on the very first visit
const DELAY_MS = 20_000; // only after the person has been browsing a while

/**
 * "Add DBMart to your home screen". Follows install-prompt best practice:
 * not on the first visit, after real engagement, remembered dismissal, never inside the installed app,
 * and an instructions card on iPhone/iPad where browsers give no install event.
 */
export function InstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
      if (standalone) return;

      const dismissed = Number(localStorage.getItem(DISMISS_KEY) || 0);
      if (dismissed && Date.now() - dismissed < DISMISS_DAYS * 86400_000) return;

      const visits = Number(localStorage.getItem(VISITS_KEY) || 0) + 1;
      localStorage.setItem(VISITS_KEY, String(visits));
      if (visits < MIN_VISITS) return;

      const ua = navigator.userAgent;
      const isIos = /iphone|ipad|ipod/i.test(ua) && !/crios|fxios/i.test(ua);

      const onPrompt = (e: Event) => {
        e.preventDefault();
        setEvent(e as InstallEvent);
      };
      window.addEventListener("beforeinstallprompt", onPrompt);
      const onInstalled = () => setVisible(false);
      window.addEventListener("appinstalled", onInstalled);

      const timer = setTimeout(() => {
        if (isIos) setIosHint(true);
        setVisible(true);
      }, DELAY_MS);

      return () => {
        clearTimeout(timer);
        window.removeEventListener("beforeinstallprompt", onPrompt);
        window.removeEventListener("appinstalled", onInstalled);
      };
    } catch {
      /* storage blocked: skip the prompt */
    }
  }, []);

  if (!visible || (!event && !iosHint)) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
    setVisible(false);
  };

  const install = async () => {
    if (!event) return;
    await event.prompt();
    const choice = await event.userChoice.catch(() => null);
    if (choice?.outcome !== "accepted") dismiss();
    else setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Install DBMart"
      className="fixed inset-x-3 bottom-24 z-[60] mx-auto max-w-md rounded-3xl border border-white/60 bg-white/90 p-4 shadow-xl backdrop-blur-xl md:bottom-6"
    >
      <button type="button" onClick={dismiss} aria-label="Not now" className="absolute right-3 top-3 rounded-full p-1.5 text-gray-500">
        <X className="h-4 w-4" />
      </button>
      <p className="pr-8 font-display font-bold text-brand-navy">Add DBMart to your home screen</p>
      {event ? (
        <>
          <p className="mt-1 text-sm text-gray-600">Opens instantly and works like an app, no download from a store.</p>
          <button
            type="button"
            onClick={install}
            className="press mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-brand-gold font-bold text-brand-navy"
          >
            <Download className="h-4 w-4" /> Install app
          </button>
        </>
      ) : (
        <p className="mt-1 flex flex-wrap items-center gap-1 text-sm text-gray-600">
          Tap <Share className="inline h-4 w-4 text-brand-navy" aria-label="Share" /> then “Add to Home Screen”.
        </p>
      )}
    </div>
  );
}
