"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, MessageSquare, Search, Send, Store, User } from "lucide-react";
import { toast } from "sonner";

export interface Thread {
  id: string; // the other user's id
  name: string;
  sub?: string;
  slug?: string;
  last: string;
  lastAt: string;
  unread: number;
}
interface Msg { id: string; content: string; created_at: string; is_mine: boolean; pending?: boolean }

const QUICK = ["Yes, it's available.", "Thanks for reaching out! How can I help?", "Can you share your location and phone number?"];

function when(iso: string) {
  const d = new Date(iso);
  if (isNaN(+d)) return "";
  const same = d.toDateString() === new Date().toDateString();
  return same ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString([], { day: "numeric", month: "short" });
}
function dayLabel(iso: string) {
  const d = new Date(iso);
  const t = new Date();
  const y = new Date(); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
}

export default function Inbox({ mode }: { mode: "vendor" | "buyer" }) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [sending, setSending] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);

  const loadThreads = useCallback(async () => {
    try {
      const url = mode === "vendor" ? "/api/vendor/messages" : "/api/messages/conversations";
      const res = await fetch(url, { cache: "no-store" });
      const json = await res.json();
      const rows: any[] = json.data || [];
      setThreads(
        rows.map((r) =>
          mode === "vendor"
            ? { id: r.id, name: r.buyer_name, sub: r.buyer_email, last: r.last_message, lastAt: r.last_message_at, unread: r.unread_count }
            : { id: r.id, name: r.vendor_name, slug: r.vendor_slug, last: r.last_message, lastAt: r.last_message_at, unread: r.unread_count }
        )
      );
    } catch {} finally { setLoading(false); }
  }, [mode]);

  const loadMsgs = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/messages?conversationUserId=${encodeURIComponent(id)}`, { cache: "no-store" });
      const json = await res.json();
      if (res.ok) setMsgs(json.data || []);
    } catch {}
  }, []);

  useEffect(() => { loadThreads(); }, [loadThreads]);

  // Poll while the tab is visible
  useEffect(() => {
    const tick = () => {
      if (document.hidden) return;
      loadThreads();
      if (active) loadMsgs(active);
    };
    const t = setInterval(tick, 8000);
    return () => clearInterval(t);
  }, [active, loadThreads, loadMsgs]);

  useEffect(() => {
    if (!active) return;
    setMsgs([]);
    lastCount.current = 0;
    loadMsgs(active).then(() => setThreads((ts) => ts.map((t) => (t.id === active ? { ...t, unread: 0 } : t))));
  }, [active, loadMsgs]);

  useEffect(() => {
    if (msgs.length !== lastCount.current) {
      bottom.current?.scrollIntoView({ behavior: lastCount.current ? "smooth" : "auto", block: "end" });
      lastCount.current = msgs.length;
    }
  }, [msgs]);

  const send = async (body = text) => {
    const content = body.trim();
    if (!active || !content || sending) return;
    setSending(true);
    setText("");
    const temp: Msg = { id: `tmp-${Date.now()}`, content, created_at: new Date().toISOString(), is_mine: true, pending: true };
    setMsgs((m) => [...m, temp]);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationUserId: active, body: content }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not send");
      await Promise.all([loadMsgs(active), loadThreads()]);
    } catch (e: any) {
      setMsgs((m) => m.filter((x) => x.id !== temp.id));
      setText(content);
      toast.error(e.message || "Could not send");
    } finally { setSending(false); }
  };

  const shown = useMemo(() => threads.filter((t) => t.name.toLowerCase().includes(q.toLowerCase())), [threads, q]);
  const cur = threads.find((t) => t.id === active);
  // Full-screen conversation: lock page scroll, Escape goes back
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setActive(null); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey); };
  }, [active]);

  const unreadTotal = threads.reduce((n, t) => n + t.unread, 0);

  if (loading) {
    return <div className="grid h-[60vh] place-items-center"><Loader2 className="h-8 w-8 animate-spin text-brand-gold" /></div>;
  }
  if (!threads.length) {
    return (
      <div className="rounded-3xl bg-white p-12 text-center shadow-sm">
        <MessageSquare className="mx-auto mb-4 h-12 w-12 text-slate-300" />
        <h3 className="font-display text-lg font-bold text-brand-navy">No messages yet</h3>
        <p className="mx-auto mt-2 max-w-sm text-slate-500">
          {mode === "vendor" ? "When buyers message you from your profile, the conversation appears here." : "Message a vendor from their profile and the conversation appears here."}
        </p>
        <Link href={mode === "vendor" ? "/dashboard/vendor/listings" : "/browse"} className="btn-gold mt-6 inline-flex h-11 px-6">
          {mode === "vendor" ? "Manage listings" : "Browse vendors"}
        </Link>
      </div>
    );
  }

  let lastDay = "";
  return (
    <div className="h-[calc(100dvh-14rem)] min-h-[480px] overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
      {/* Threads */}
      <aside className="flex h-full min-h-0 flex-col">
        <div className="border-b border-slate-100 p-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search conversations" aria-label="Search conversations"
              className="h-10 w-full rounded-full bg-slate-100 pl-9 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold" />
          </div>
          {unreadTotal > 0 && <p className="mt-2 px-1 text-xs font-semibold text-brand-gold">{unreadTotal} unread</p>}
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {shown.map((t) => (
            <li key={t.id}>
              <button onClick={() => setActive(t.id)} className={`press flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${active === t.id ? "bg-brand-gold/10" : ""}`}>
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-navy/10 text-brand-navy">
                  {mode === "buyer" ? <Store className="h-5 w-5" /> : <User className="h-5 w-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className={`truncate text-sm ${t.unread ? "font-bold" : "font-semibold"} text-brand-navy`}>{t.name}</span>
                    <span className="shrink-0 text-[11px] text-slate-400">{when(t.lastAt)}</span>
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <span className={`truncate text-xs ${t.unread ? "font-semibold text-slate-700" : "text-slate-500"}`}>{t.last}</span>
                    {t.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-gold px-1.5 text-[11px] font-bold text-brand-navy">{t.unread}</span>}
                  </span>
                </span>
              </button>
            </li>
          ))}
          {!shown.length && <li className="p-6 text-center text-sm text-slate-400">No match</li>}
        </ul>
      </aside>

      {/* Conversation */}
      {cur && (
      <section role="dialog" aria-label={`Conversation with ${cur.name}`} className="fixed inset-0 z-[60] flex min-h-0 flex-col bg-white">
        <div className="mx-auto flex h-full w-full max-w-3xl min-h-0 flex-col sm:border-x sm:border-slate-100">
          <>
            <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
              <button onClick={() => setActive(null)} className="press grid h-10 w-10 place-items-center rounded-full hover:bg-slate-100" aria-label="Back to conversations"><ArrowLeft className="h-5 w-5" /></button>
              <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-navy/10 text-brand-navy">{mode === "buyer" ? <Store className="h-5 w-5" /> : <User className="h-5 w-5" />}</span>
              <div className="min-w-0">
                {mode === "buyer" && cur.slug ? (
                  <Link href={`/vendors/${cur.slug}`} className="block truncate text-sm font-bold text-brand-navy hover:underline">{cur.name}</Link>
                ) : <p className="truncate text-sm font-bold text-brand-navy">{cur.name}</p>}
                {cur.sub && <p className="truncate text-xs text-slate-400">{cur.sub}</p>}
              </div>
            </header>
            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto bg-slate-50/70 px-4 py-4">
              {msgs.map((m) => {
                const label = dayLabel(m.created_at);
                const showDay = label !== lastDay;
                lastDay = label;
                return (
                  <div key={m.id}>
                    {showDay && <p className="my-3 text-center text-[11px] font-medium text-slate-400">{label}</p>}
                    <div className={`flex ${m.is_mine ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm shadow-sm sm:max-w-[70%] ${m.is_mine ? "rounded-br-md bg-brand-navy text-white" : "rounded-bl-md bg-white text-slate-800"} ${m.pending ? "opacity-60" : ""}`}>
                        {m.content}
                        <span className={`mt-1 block text-right text-[10px] ${m.is_mine ? "text-white/60" : "text-slate-400"}`}>{when(m.created_at)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottom} />
            </div>
            {mode === "vendor" && (
              <div className="flex gap-2 overflow-x-auto border-t border-slate-100 px-3 pt-2">
                {QUICK.map((r) => (
                  <button key={r} onClick={() => send(r)} className="press shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50">{r}</button>
                ))}
              </div>
            )}
            <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2 p-3">
              <textarea
                value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={5000} aria-label="Message"
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                placeholder="Write a message"
                className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold"
              />
              <button disabled={!text.trim() || sending} aria-label="Send" className="btn-gold grid h-11 w-11 place-items-center !p-0 disabled:opacity-50"><Send className="h-4 w-4" /></button>
            </form>
          </>
        </div>
      </section>
      )}
    </div>
  );
}
