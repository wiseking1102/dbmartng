"use client";

import { useEffect, useRef, useCallback, useState } from "react";

/**
 * Tawk.to Live Chat Widget
 *
 * Injects the Tawk.to chat script into the page and provides
 * programmatic control via the Tawk_API global.
 *
 * The widget is hidden by default — use the exposed methods
 * (maximize, showWidget) to open it on user interaction.
 *
 * Requires environment variables:
 *   NEXT_PUBLIC_TAWK_PROPERTY_ID — your Tawk.to property ID
 *   NEXT_PUBLIC_TAWK_WIDGET_ID   — your Tawk.to widget ID
 */

// Declare the Tawk_API global so TypeScript doesn't complain
declare global {
  interface Window {
    Tawk_API?: {
      hideWidget?: () => void;
      showWidget?: () => void;
      maximize?: () => void;
      minimize?: () => void;
      toggleVisibility?: () => void;
      isChatHidden?: () => boolean;
      onLoad?: () => void;
      visitor?: {
        name?: string;
        email?: string;
      };
    };
    Tawk_LoadStart?: Date;
  }
}

interface LiveChatViewProps {
  /** Called when Tawk.to script has loaded and is ready */
  onReady?: () => void;
  /** Called when an error occurs */
  onError?: (error: Error) => void;
}

export function LiveChatView({ onReady, onError }: LiveChatViewProps) {
  const [state, setState] = useState<"loading" | "ready" | "unconfigured" | "failed">("loading");
  const cb = useRef({ onReady, onError });
  cb.current = { onReady, onError };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let propertyId = process.env.NEXT_PUBLIC_TAWK_PROPERTY_ID || "";
      let widgetId = process.env.NEXT_PUBLIC_TAWK_WIDGET_ID || "";
      try {
        const c = await fetch("/api/public-config").then((r) => r.json());
        propertyId = c.tawk_property_id || propertyId;
        widgetId = c.tawk_widget_id || widgetId;
      } catch {}
      if (cancelled) return;
      if (!propertyId || !widgetId) {
        setState("unconfigured");
        cb.current.onError?.(new Error("Live chat is not configured"));
        return;
      }
      const markReady = () => {
        window.Tawk_API?.hideWidget?.();
        setState("ready");
        cb.current.onReady?.();
      };
      // Script already on the page (survives unmounts on purpose)
      if (document.getElementById("tawk-to-script")) {
        if (window.Tawk_API?.maximize) markReady();
        else {
          const prev = window.Tawk_API?.onLoad;
          window.Tawk_API = window.Tawk_API || {};
          window.Tawk_API.onLoad = () => { prev?.(); markReady(); };
        }
        return;
      }
      window.Tawk_API = window.Tawk_API || {};
      window.Tawk_LoadStart = new Date();
      window.Tawk_API.onLoad = markReady;
      const script = document.createElement("script");
      script.id = "tawk-to-script";
      script.async = true;
      script.src = `https://embed.tawk.to/${propertyId}/${widgetId}`;
      script.charset = "UTF-8";
      script.setAttribute("crossorigin", "*");
      script.onerror = () => {
        script.remove();
        if (!cancelled) setState("failed");
        cb.current.onError?.(new Error("Failed to load live chat widget"));
      };
      document.body.appendChild(script);
    })();
    return () => { cancelled = true; };
  }, []);

  // ─── Open chat ───
  const openChat = useCallback(() => {
    if (!window.Tawk_API) return;
    if (window.Tawk_API.showWidget) {
      window.Tawk_API.showWidget();
    }
    if (window.Tawk_API.maximize) {
      window.Tawk_API.maximize();
    }
  }, []);

  return (
    <div className="flex flex-col items-center justify-center h-full py-8 px-6 text-center">
      {/* Connection status */}
      <div className="w-16 h-16 rounded-2xl bg-accent-success/10 flex items-center justify-center mb-4">
        <div className="relative">
          <div className="w-6 h-6 rounded-full bg-accent-success" />
          <span className="absolute inset-0 w-6 h-6 rounded-full bg-accent-success animate-ping opacity-30" />
        </div>
      </div>

      <h3 className="text-lg font-bold text-brand-navy mb-2">
        Live Support
      </h3>
      <p className="text-sm text-gray-500 mb-6 max-w-[260px]">
        Connect with our support team in real-time. We typically respond within a few minutes.
      </p>

      <button
        onClick={openChat}
        disabled={state !== "ready"}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-navy text-white hover:bg-brand-navy-light transition-all duration-200 font-semibold text-sm shadow-md hover:shadow-lg active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
      >
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        {state === "ready" ? "Start Live Chat" : state === "loading" ? "Connecting..." : "Chat unavailable"}
      </button>

      {(state === "unconfigured" || state === "failed") && (
        <p className="text-xs text-gray-500 mt-3">Live chat is offline right now. Please use messages or email support.</p>
      )}
      <p className="text-[11px] text-gray-300 mt-4">
        Powered by Tawk.to • Messages are handled by our team
      </p>
    </div>
  );
}
