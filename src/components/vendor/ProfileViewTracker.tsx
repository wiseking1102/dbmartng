"use client";

import { useEffect } from "react";

// Records one profile view per vendor per browser session.
export default function ProfileViewTracker({ vendorId }: { vendorId: string }) {
  useEffect(() => {
    const key = `viewed:${vendorId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
    fetch("/api/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vendorId }),
      keepalive: true,
    }).catch(() => {});
  }, [vendorId]);
  return null;
}
