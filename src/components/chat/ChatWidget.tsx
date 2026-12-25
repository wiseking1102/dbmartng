"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence, LayoutGroup, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";
import {
  MessageCircle,
  X,
  Minus,
  Send,
  Sparkles,
  Loader2,
  User,
  AlertTriangle,
  RefreshCw,
  Headphones,
  Store,
  ShoppingBag,
  CircleHelp,
  ArrowUpRight,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { ErrorBoundary } from "./ErrorBoundary";
import { LiveChatView } from "./LiveChatView";

// ─── Types ──────────────────────────────────────────────────

interface ChatMessage {
  role: "user" | "model";
  text: string;
  id: string;
}

interface ChatHistory {
  role: "user" | "model";
  text: string;
}

type ChatMode = "ai" | "live";

// Render assistant links as real anchors. Only safe web/contact and same-site
// relative URLs are allowed; all other text remains ordinary escaped React text.
function renderChatText(value: string) {
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)|(https?:\/\/[^\s<>]+)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(value)) !== null) {
    if (match.index > lastIndex) parts.push(value.slice(lastIndex, match.index));
    const label = match[1];
    let href = match[2] || match[3] || "";
    // Remove punctuation commonly attached to a URL in prose.
    const trailing = href.match(/[.,!?;:]+$/)?.[0] || "";
    if (trailing) href = href.slice(0, -trailing.length);
    const safe = /^(https?:\/\/|\/)/i.test(href);
    if (safe && href) {
      parts.push(
        <a
          key={`chat-link-${match.index}`}
          href={href}
          target={href.startsWith("/") ? undefined : "_blank"}
          rel={href.startsWith("/") ? undefined : "noopener noreferrer"}
          className="my-0.5 inline-flex max-w-full items-center gap-1 rounded-lg border border-brand-gold/30 bg-brand-gold/10 px-2 py-1 font-semibold text-brand-navy no-underline transition-colors hover:border-brand-gold hover:bg-brand-gold/20 break-all [overflow-wrap:anywhere] cursor-pointer"
          onClick={(event) => event.stopPropagation()}
        >
          {label || href}
        </a>
      );
      if (trailing) parts.push(trailing);
    } else {
      parts.push(match[0]);
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < value.length) parts.push(value.slice(lastIndex));
  return parts;
}

// ─── Quick actions ──────────────────────────────────────────

const QUICK_ACTIONS = [
  { label: "How does pricing work?", prompt: "How does DBMartNG pricing work? What are the Free and Pro plans?" },
  { label: "Find fashion vendors", prompt: "Can you help me find fashion vendors in Lagos?" },
  { label: "How to become a vendor?", prompt: "How do I list my business on DBMartNG?" },
  { label: "Contact options", prompt: "How can I contact a vendor on DBMartNG?" },
];

// ─── Component ──────────────────────────────────────────────

export function ChatWidget() {
  const pathname = usePathname();
  const hasDashboardTabBar = pathname.startsWith("/dashboard");
  const isVendorProfilePage = pathname.startsWith("/vendors/");
  const isMessagesPage =
    pathname === "/messages" ||
    pathname.startsWith("/messages/") ||
    pathname === "/inbox" ||
    pathname.startsWith("/inbox/") ||
    /^\/dashboard\/(?:[^/]+\/)?messages(?:\/|$)/.test(pathname);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    document.body.classList.toggle("dashboard-chat-safe-area", hasDashboardTabBar);
    return () => document.body.classList.remove("dashboard-chat-safe-area");
  }, [hasDashboardTabBar]);

  const [isOpen, setIsOpen] = useState(false);
  const autoMinimizeTimerRef = useRef<number | null>(null);
  const hasAutoOpenedRef = useRef(false);
  const cancelAutoMinimize = useCallback(() => {
    if (autoMinimizeTimerRef.current) {
      window.clearTimeout(autoMinimizeTimerRef.current);
      autoMinimizeTimerRef.current = null;
    }
  }, []);

  // Desktop keeps the full assistant available. On phones, show a short
  // introduction once, then collapse to the compact launcher unless used.
  useEffect(() => {
    if (isMessagesPage || hasAutoOpenedRef.current) return;
    hasAutoOpenedRef.current = true;

    if (window.matchMedia("(min-width: 640px)").matches) {
      setIsOpen(true);
      return;
    }

    const openTimer = window.setTimeout(() => {
      setIsOpen(true);
      autoMinimizeTimerRef.current = window.setTimeout(() => {
        setIsOpen(false);
        autoMinimizeTimerRef.current = null;
      }, 4500);
    }, 900);

    return () => {
      window.clearTimeout(openTimer);
      cancelAutoMinimize();
    };
  }, [isMessagesPage, cancelAutoMinimize]);

  useEffect(() => () => cancelAutoMinimize(), [cancelAutoMinimize]);

  const [liveUrl, setLiveUrl] = useState("");
  useEffect(() => {
    fetch("/api/public-config").then((r) => r.json()).then((c) => setLiveUrl(c.live_chat_url || "")).catch(() => {});
  }, []);
  const [mode, setMode] = useState<ChatMode>("ai");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // ── Auto-scroll to bottom ──
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── Focus input when panel opens ──
  useEffect(() => {
    if (isOpen && mode === "ai") {
      setTimeout(() => inputRef.current?.focus(), 350);
    }
  }, [isOpen, mode]);

  // ── Welcome message on first open (AI mode only) ──
  useEffect(() => {
    if (isOpen && mode === "ai" && messages.length === 0) {
      setMessages([
        {
          role: "model",
          text: "👋 Hi there! I'm DBAssist, your DBMart marketplace assistant. I can help you discover businesses, find products, understand how DBMart works and connect with vendors. What can I help you with today?",
          id: "welcome",
        },
      ]);
    }
  }, [isOpen, mode, messages.length]);

  // ── Switch mode ──
  const switchMode = useCallback((newMode: ChatMode) => {
    setMode(newMode);
    setError(null);
    // Cancel any in-flight AI request when tabbing away
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsLoading(false);
  }, []);

  // ── Send message (AI mode only) ──
  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isLoading) return;

      const userMessage: ChatMessage = {
        role: "user",
        text: text.trim(),
        id: `user-${Date.now()}`,
      };

      setMessages((prev) => [...prev, userMessage]);
      setInput("");
      if (inputRef.current) inputRef.current.style.height = "48px";
      setShowSuggestions(false);
      setIsLoading(true);
      setError(null);

      const history: ChatHistory[] = messages
        .filter((m) => m.id !== "welcome")
        .map((m) => ({ role: m.role, text: m.text }));

      try {
        abortRef.current = new AbortController();

        const response = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text.trim(),
            history,
          }),
          signal: abortRef.current.signal,
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || "Failed to get response");
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error("No response stream available");

        const decoder = new TextDecoder();
        let botText = "";
        let hasStarted = false;
        const botMessageId = `bot-${Date.now()}`;

        while (true) {
          const { done, value } = await reader.read();
          const chunk = done ? decoder.decode() : decoder.decode(value, { stream: true });
          if (chunk) {
            botText += chunk;
            if (!hasStarted) {
              hasStarted = true;
              setMessages((prev) => [...prev, { role: "model", text: botText, id: botMessageId }]);
            } else {
              setMessages((prev) =>
                prev.map((m) => m.id === botMessageId ? { ...m, text: botText } : m)
              );
            }
          }
          if (done) break;
        }
        if (!hasStarted) throw new Error("DBAssist returned an empty response. Please try again.");
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;

        const errMsg =
          err instanceof Error ? err.message : "Something went wrong";
        setError(errMsg);

        setMessages((prev) => [
          ...prev,
          {
            role: "model",
            text: `I apologise, but I encountered an issue. ${errMsg} Please try again.`,
            id: `error-${Date.now()}`,
          },
        ]);
      } finally {
        setIsLoading(false);
        abortRef.current = null;
      }
    },
    [messages, isLoading]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleQuickAction = (prompt: string) => {
    sendMessage(prompt);
  };

  const handleRetry = () => {
    const lastUserMessage = [...messages]
      .reverse()
      .find((m) => m.role === "user");
    if (lastUserMessage) {
      sendMessage(lastUserMessage.text);
    }
  };

  const handleMinimize = useCallback(() => {
    // Keep any in-flight answer running; minimizing is not the same as closing.
    setIsOpen(false);
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const handleNewChat = () => {
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = null;
    setIsLoading(false);
    setError(null);
    setInput("");
    setShowSuggestions(true);
    setMessages([{
      role: "model",
      text: "👋 Hi there! I'm DBAssist, your DBMart marketplace assistant. I can help you discover businesses, find products, understand how DBMart works and connect with vendors. What can I help you with today?",
      id: "welcome",
    }]);
  };

  const handleComposerKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage(input);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") handleClose();
    };
    const previousOverflow = document.body.style.overflow;
    if (window.innerWidth < 640) document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, handleClose]);

  // ── Render ──

  if (isMessagesPage) return null;

  const isWelcome = messages.length === 1 && messages[0]?.id === "welcome";
  const promptCards = [
    { title: "Find a business", description: "Discover trusted vendors", icon: Store, prompt: "Help me find businesses and vendors on DBMart." },
    { title: "Explore products", description: "Search the marketplace", icon: ShoppingBag, prompt: "Help me find products listed on DBMart." },
    { title: "How DBMart works", description: "Get platform guidance", icon: CircleHelp, prompt: "Explain how DBMart works and how I can use it." },
    { title: "Become a vendor", description: "Start selling on DBMart", icon: ArrowUpRight, prompt: "How do I register and become a vendor on DBMart?" },
  ];

  return (
    <LayoutGroup id="dbassist-widget">
    <>
      {/* Floating launcher */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            layoutId="dbassist-window"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.92 }}
            whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.025 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
            onClick={() => { cancelAutoMinimize(); setIsOpen(true); }}
            className={`fixed ${hasDashboardTabBar ? "bottom-[calc(6rem+env(safe-area-inset-bottom))] md:bottom-7" : "bottom-5 sm:bottom-7"} right-4 sm:right-7 z-[70] group flex items-center ${isVendorProfilePage ? "h-14 w-14 justify-center rounded-full border border-white/15 bg-brand-navy p-1" : "h-14 w-14 justify-center rounded-full border border-white/15 bg-brand-navy p-1 sm:h-auto sm:w-auto sm:justify-start sm:gap-3 sm:pl-2 sm:pr-5 sm:py-2"} text-white shadow-[0_14px_40px_rgba(9,25,48,0.28)] ring-1 ring-black/5 transition-all duration-300 hover:shadow-[0_18px_48px_rgba(9,25,48,0.36)]`}
            aria-label="Open DBAssist support chat"
            aria-expanded={isOpen}
            aria-controls="dbassist-widget-panel"
          >
            <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-gold text-brand-navy shadow-inner ${isVendorProfilePage ? "h-12 w-12" : ""}`}>
              <MessageCircle className="h-[21px] w-[21px] transition-transform duration-300 group-hover:scale-110" strokeWidth={2.1} />
              {!isVendorProfilePage && <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-[2.5px] border-brand-navy bg-emerald-400" />}
            </span>
            {!isVendorProfilePage && <>
              <span className="hidden sm:flex flex-col items-start leading-tight">
                <span className="text-[13px] font-semibold tracking-[-0.01em]">Chat with DBAssist</span>
                <span className="mt-1 text-[10px] font-medium text-white/65">Here to help you shop smarter</span>
              </span>
              <ArrowUpRight className="hidden sm:block ml-1 h-4 w-4 text-brand-gold/80 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </>}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Redesigned assistant panel */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-[69] bg-slate-950/35 backdrop-blur-[3px] sm:hidden"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleClose}
              aria-hidden="true"
            />
            <motion.section
              layoutId="dbassist-window"
              id="dbassist-widget-panel"
              role="dialog"
              aria-modal="true"
              aria-label="DBAssist marketplace assistant"
              tabIndex={-1}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.88 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.9 }}
              transition={prefersReducedMotion ? { duration: 0 } : { type: "spring", stiffness: 390, damping: 34, mass: 0.82 }}
              style={{ transformOrigin: "bottom right" }}
              onPointerDownCapture={cancelAutoMinimize}
              onKeyDownCapture={cancelAutoMinimize}
              onFocusCapture={cancelAutoMinimize}
              className="fixed inset-x-0 bottom-0 z-[70] flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-[#fbfcfe] font-sans text-[14px] antialiased shadow-[0_28px_90px_rgba(8,22,43,0.28)] ring-1 ring-slate-900/10 sm:inset-x-auto sm:bottom-7 sm:right-7 sm:h-[min(790px,calc(100dvh-3.5rem))] sm:max-h-[calc(100dvh-3.5rem)] sm:w-[min(460px,calc(100vw-3.5rem))] sm:rounded-[28px]"
            >
              {/* Brand header */}
              <div className="relative isolate shrink-0 overflow-hidden bg-brand-navy text-white">
                <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-brand-gold/15 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-24 left-12 h-40 w-40 rounded-full bg-blue-400/10 blur-3xl" />
                <div className="relative px-5 pb-4 pt-[max(1.1rem,env(safe-area-inset-top))] sm:px-6 sm:pt-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-[17px] bg-brand-gold text-brand-navy shadow-[0_7px_20px_rgba(0,0,0,0.18)]">
                        <Sparkles className="h-6 w-6" strokeWidth={1.9} />
                        <span className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-[2.5px] border-brand-navy bg-emerald-400" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-[17px] font-semibold tracking-[-0.035em]">DBAssist</p>
                          <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-brand-gold">AI</span>
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-white/65">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          Your DBMart marketplace guide
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {messages.length > 1 && mode === "ai" && (
                        <button onClick={handleNewChat} className="flex h-9 items-center gap-1.5 rounded-full border border-white/15 px-3 text-[11px] font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white" aria-label="Start a new chat" title="New chat">
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">New chat</span>
                        </button>
                      )}
                      <button onClick={handleMinimize} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white/80 transition-all hover:-translate-y-0.5 hover:bg-white/10 hover:text-white active:scale-95" aria-label="Minimize DBAssist" title="Minimize">
                        <Minus className="h-[18px] w-[18px]" />
                      </button>
                      <button onClick={handleClose} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white/80 transition-all hover:rotate-90 hover:bg-white/10 hover:text-white active:scale-95" aria-label="Close DBAssist">
                        <X className="h-[18px] w-[18px]" />
                      </button>
                    </div>
                  </div>

                  {/* Mode switch */}
                  <div className="mt-5 flex rounded-2xl border border-white/10 bg-black/15 p-1">
                    <button onClick={() => switchMode("ai")} className={`flex h-9 flex-1 items-center justify-center gap-2 rounded-xl text-[12px] font-semibold transition-all ${mode === "ai" ? "bg-white text-brand-navy shadow-sm" : "text-white/65 hover:bg-white/10 hover:text-white"}`} aria-pressed={mode === "ai"}>
                      <Sparkles className="h-3.5 w-3.5" /> DBAssist
                    </button>
                    <button onClick={() => switchMode("live")} className={`flex h-9 flex-1 items-center justify-center gap-2 rounded-xl text-[12px] font-semibold transition-all ${mode === "live" ? "bg-white text-brand-navy shadow-sm" : "text-white/65 hover:bg-white/10 hover:text-white"}`} aria-pressed={mode === "live"}>
                      <Headphones className="h-3.5 w-3.5" /> Human support
                    </button>
                  </div>
                </div>
                <div className="h-[3px] bg-gradient-to-r from-brand-gold via-amber-300 to-transparent" />
              </div>

              {mode === "ai" ? (
                <>
                  {/* Conversation / welcome stage */}
                  <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-[radial-gradient(ellipse_at_top,_rgba(226,232,240,0.55),_transparent_55%)] px-4 pb-5 pt-5 sm:px-5">
                    {isWelcome ? (
                      <div className="flex min-h-full flex-col">
                        <div className="mb-5 px-1 pt-1">
                          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-emerald-700">
                            <ShieldCheck className="h-3 w-3" /> Marketplace assistant online
                          </div>
                          <h2 className="max-w-[340px] text-[27px] font-semibold leading-[1.13] tracking-[-0.055em] text-slate-900 sm:text-[30px]">Good to see you. <span className="text-brand-navy">What are we looking for?</span></h2>
                          <p className="mt-3 max-w-[340px] text-[13px] leading-[1.65] text-slate-500">Find businesses, discover products or get clear answers about using DBMart. Start with one of these.</p>
                        </div>

                        <div className="mb-3 flex items-center justify-between px-1">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Explore DBMart</p>
                          <span className="text-[10px] font-medium text-slate-400">Choose a shortcut</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          {promptCards.map((card, index) => {
                            const Icon = card.icon;
                            return (
                              <motion.button
                                key={card.title}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: index * 0.055 }}
                                onClick={() => handleQuickAction(card.prompt)}
                                className="group flex min-h-[116px] flex-col items-start rounded-[19px] border border-slate-200/80 bg-white p-3.5 text-left shadow-[0_3px_12px_rgba(15,23,42,0.025)] transition-all hover:-translate-y-0.5 hover:border-brand-gold/60 hover:shadow-[0_10px_24px_rgba(15,23,42,0.08)] active:scale-[0.98]"
                              >
                                <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-navy transition-colors group-hover:bg-brand-gold"><Icon className="h-[17px] w-[17px]" strokeWidth={1.9} /></span>
                                <span className="text-[12px] font-semibold tracking-[-0.015em] text-slate-800">{card.title}</span>
                                <span className="mt-1 text-[10px] leading-4 text-slate-400">{card.description}</span>
                              </motion.button>
                            );
                          })}
                        </div>

                        <div className="mt-auto pt-5">
                          <div className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/80 px-3.5 py-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-navy text-brand-gold"><MessageCircle className="h-4 w-4" /></div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-semibold text-slate-700">Prefer to ask your own question?</p>
                              <p className="mt-0.5 text-[10px] text-slate-400">Type anything about DBMart below.</p>
                            </div>
                            <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-300" />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-5">
                        <div className="flex items-center justify-center">
                          <span className="rounded-full border border-slate-200/80 bg-white/80 px-3 py-1 text-[10px] font-medium text-slate-400 shadow-sm">You're chatting with DBAssist</span>
                        </div>
                        {messages.filter((msg) => msg.id !== "welcome").map((msg) => (
                          <div key={msg.id} className={`flex min-w-0 w-full items-end gap-2.5 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                            {msg.role === "model" ? (
                              <div className="mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-[12px] bg-brand-navy text-brand-gold shadow-sm"><Sparkles className="h-4 w-4" /></div>
                            ) : null}
                            <div className={`min-w-0 max-w-[84%] ${msg.role === "user" ? "items-end" : "items-start"} flex flex-col`}>
                              <span className={`mb-1.5 px-1 text-[10px] font-semibold tracking-[0.02em] ${msg.role === "user" ? "text-slate-400" : "text-brand-navy/70"}`}>{msg.role === "user" ? "You" : "DBAssist"}</span>
                              <div className={`min-w-0 rounded-[20px] px-4 py-3.5 text-[13px] font-normal leading-[1.7] tracking-[-0.01em] [overflow-wrap:anywhere] ${msg.role === "user" ? "rounded-br-md bg-brand-navy text-white shadow-[0_5px_16px_rgba(11,31,58,0.14)]" : "rounded-bl-md border border-slate-200/80 bg-white text-slate-700 shadow-[0_4px_16px_rgba(15,23,42,0.035)] [&_a]:text-brand-navy"}`}>
                                <div className="whitespace-pre-wrap [overflow-wrap:anywhere]">{renderChatText(msg.text)}</div>
                              </div>
                            </div>
                          </div>
                        ))}
                        {isLoading && (
                          <div className="flex items-end gap-2.5" role="status" aria-label="DBAssist is typing">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[12px] bg-brand-navy text-brand-gold"><Sparkles className="h-4 w-4" /></div>
                            <div className="rounded-[18px] rounded-bl-md border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm">
                              <span className="sr-only">DBAssist is typing</span>
                              <div className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-gold" /><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-gold [animation-delay:150ms]" /><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-gold [animation-delay:300ms]" /></div>
                            </div>
                          </div>
                        )}
                        {error && !isLoading && (
                          <div className="flex justify-center"><button onClick={handleRetry} className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-4 py-2.5 text-[12px] font-semibold text-rose-700 transition-colors hover:bg-rose-100"><AlertTriangle className="h-3.5 w-3.5" /> Something went wrong. Try again <RefreshCw className="h-3.5 w-3.5" /></button></div>
                        )}
                        {showSuggestions && messages.length > 1 && (
                          <div className="ml-10 flex flex-wrap gap-2">
                            {QUICK_ACTIONS.slice(0, 3).map((action) => <button key={action.label} onClick={() => handleQuickAction(action.prompt)} className="rounded-full border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-600 shadow-sm transition-colors hover:border-brand-gold hover:text-brand-navy">{action.label}</button>)}
                          </div>
                        )}
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Composer */}
                  <div className="shrink-0 border-t border-slate-200/80 bg-white px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3.5 sm:px-5 sm:pb-4">
                    <form onSubmit={handleSubmit} className="flex items-end gap-2 rounded-[20px] border border-slate-200 bg-slate-50 p-2 shadow-[0_3px_12px_rgba(15,23,42,0.035)] transition-all focus-within:border-brand-gold/70 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(214,170,82,0.12)]">
                      <textarea
                        ref={inputRef}
                        rows={1}
                        value={input}
                        onChange={(e) => {
                          setInput(e.target.value);
                          e.currentTarget.style.height = "48px";
                          e.currentTarget.style.height = `${Math.min(e.currentTarget.scrollHeight, 116)}px`;
                        }}
                        onKeyDown={handleComposerKeyDown}
                        placeholder="Ask about products, vendors or DBMart..."
                        disabled={isLoading}
                        aria-label="Message DBAssist"
                        className="max-h-[116px] min-h-[44px] min-w-0 flex-1 resize-none bg-transparent px-2.5 py-3 text-[13px] leading-5 text-slate-800 outline-none placeholder:text-slate-400 disabled:opacity-50"
                      />
                      <button type="submit" disabled={!input.trim() || isLoading} aria-label="Send message" className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-brand-navy text-white shadow-md shadow-brand-navy/15 transition-all hover:-translate-y-0.5 hover:bg-brand-navy-light active:translate-y-0 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none">
                        {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      </button>
                    </form>
                    <div className="mt-2.5 flex items-center justify-between px-1">
                      <span className="text-[10px] text-slate-400">Enter to send · Shift + Enter for a new line</span>
                      <span className="flex items-center gap-1 text-[10px] font-medium text-slate-400"><ShieldCheck className="h-3 w-3 text-emerald-500" /> DBMart AI</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#fbfcfe]">
                  <div className="border-b border-slate-200/80 bg-white px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-navy text-brand-gold"><Headphones className="h-5 w-5" /></div>
                      <div><p className="text-[13px] font-semibold text-slate-800">Talk to a real person</p><p className="mt-0.5 text-[11px] text-slate-400">Our support team is here to help.</p></div>
                    </div>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                    <ErrorBoundary
                      name="Live Chat"
                      fallback={
                        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600"><AlertTriangle className="h-7 w-7" /></div>
                          <h3 className="mb-2 text-[16px] font-semibold text-slate-900">Live chat unavailable</h3>
                          <p className="mb-4 max-w-[260px] text-[12px] leading-5 text-slate-500">You can still reach our team by email.</p>
                          <a href="mailto:support@dbmart.ng" className="rounded-full bg-brand-navy px-5 py-2.5 text-[12px] font-semibold text-white">Email support</a>
                        </div>
                      }
                    >
                      {liveUrl ? (
                        <div className="flex flex-col items-center rounded-[22px] border border-slate-200 bg-white px-6 py-10 text-center shadow-sm">
                          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-gold/15 text-brand-navy"><Headphones className="h-7 w-7" /></div>
                          <h3 className="mb-2 text-[16px] font-semibold text-slate-900">Let's get you sorted.</h3>
                          <p className="mb-5 max-w-[260px] text-[12px] leading-5 text-slate-500">Start a live conversation with the DBMart support team. We'll help as soon as someone is available.</p>
                          <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-navy px-6 text-[12px] font-semibold text-white shadow-md shadow-brand-navy/15 transition-all hover:-translate-y-0.5 hover:bg-brand-navy-light">Start live chat <ArrowUpRight className="h-4 w-4" /></a>
                        </div>
                      ) : <LiveChatView />}
                    </ErrorBoundary>
                  </div>
                  <div className="border-t border-slate-200/80 bg-white px-5 py-3 text-center text-[10px] text-slate-400">For quick answers, switch back to DBAssist.</div>
                </div>
              )}
            </motion.section>
          </>
        )}
      </AnimatePresence>
    </>
    </LayoutGroup>
  );
}
