"use client";

import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";

const DISMISS_KEY = "dbmart-push-dismissed";
const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

function toKey(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/**
 * Asks signed-in users (dashboards only) to turn on phone notifications, after a tap, never on load.
 * Also silently re-saves the subscription if permission was already granted.
 */
export function PushPrompt() {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!VAPID || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
    (async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        if (Notification.permission === "granted") {
          const sub = (await reg.pushManager.getSubscription()) ||
            (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(VAPID) }));
          await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub) });
          return;
        }
        if (Notification.permission === "denied") return;
        const d = Number(localStorage.getItem(DISMISS_KEY) || 0);
        if (d && Date.now() - d < 7 * 86400_000) return;
        setShow(true);
      } catch {}
    })();
  }, []);

  async function enable() {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(VAPID) });
        await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub) });
      }
    } catch {}
    setBusy(false);
    setShow(false);
  }

  if (!show) return null;
  return (
    <div className="fixed inset-x-3 top-3 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-white p-3 pr-2 shadow-xl ring-1 ring-black/10">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-navy text-white"><Bell size={18} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-brand-ink">Get instant alerts</p>
        <p className="text-xs text-slate-600">New messages, approvals and orders on your phone.</p>
      </div>
      <button onClick={enable} disabled={busy} className="rounded-full bg-amber-500 px-4 py-2 text-sm font-bold text-brand-navy disabled:opacity-60">Turn on</button>
      <button aria-label="Not now" onClick={() => { localStorage.setItem(DISMISS_KEY, String(Date.now())); setShow(false); }} className="p-2 text-slate-500"><X size={16} /></button>
    </div>
  );
}
