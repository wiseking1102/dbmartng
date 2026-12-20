"use client";

import { useEffect, useState } from "react";
import { Loader2, Send, Search, X } from "lucide-react";
import { toast } from "sonner";

type VendorHit = { id: string; business_name: string; email: string | null; owner: string | null };

export default function AdminMessagesPage() {
  const [audience, setAudience] = useState<"all" | "vendor">("all");
  const [total, setTotal] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<VendorHit[]>([]);
  const [vendor, setVendor] = useState<VendorHit | null>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState(true);
  const [inApp, setInApp] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    fetch("/api/admin/broadcast").then((r) => r.json()).then((d) => setTotal(d.total ?? null)).catch(() => {});
  }, []);

  useEffect(() => {
    if (audience !== "vendor" || vendor || q.trim().length < 2) {
      setHits([]);
      return;
    }
    const t = setTimeout(() => {
      fetch(`/api/admin/broadcast?q=${encodeURIComponent(q.trim())}`)
        .then((r) => r.json())
        .then((d) => setHits(d.data ?? []))
        .catch(() => setHits([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q, audience, vendor]);

  const ready = subject.trim() && message.trim() && (email || inApp) && (audience === "all" || vendor);

  async function send() {
    const who = audience === "all" ? `all ${total ?? ""} vendors` : vendor!.business_name;
    if (!window.confirm(`Send this message to ${who}?`)) return;
    setSending(true);
    try {
      const res = await fetch("/api/admin/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audience, vendorId: vendor?.id, subject, message, sendEmail: email, sendInApp: inApp }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not send");
      toast.success(
        `Sent to ${d.recipients} vendor${d.recipients === 1 ? "" : "s"}${email ? ` · ${d.emailed} emailed` : ""}${inApp ? ` · ${d.inApp} in-app` : ""}`
      );
      if (d.emailFailed) toast.error(`${d.emailFailed} emails failed${d.warning ? `: ${d.warning}` : ""}`);
      setSubject("");
      setMessage("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send");
    } finally {
      setSending(false);
    }
  }

  const field = "w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 focus:outline-none focus:ring-2 focus:ring-brand-gold";

  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-navy">Message vendors</h1>
        <p className="text-sm text-gray-600">Write once. Vendors get it by email and in their notifications.</p>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-gray-100 p-1">
        {(["all", "vendor"] as const).map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => { setAudience(a); setVendor(null); setQ(""); }}
            className={`rounded-xl py-2.5 text-sm font-semibold transition ${audience === a ? "bg-white text-brand-navy shadow" : "text-gray-600"}`}
          >
            {a === "all" ? `All vendors${total !== null ? ` (${total})` : ""}` : "One vendor"}
          </button>
        ))}
      </div>

      {audience === "vendor" && (
        <div className="space-y-2">
          {vendor ? (
            <div className="flex items-center justify-between rounded-2xl border border-brand-navy/20 bg-white px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-brand-navy">{vendor.business_name}</p>
                <p className="truncate text-xs text-gray-500">{vendor.email || "No email on file"}</p>
              </div>
              <button type="button" aria-label="Choose another vendor" onClick={() => { setVendor(null); setQ(""); }}>
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search vendor by business name" className={`${field} pl-11`} />
              </div>
              {hits.map((h) => (
                <button key={h.id} type="button" onClick={() => setVendor(h)} className="block w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-left">
                  <span className="block truncate font-semibold text-brand-navy">{h.business_name}</span>
                  <span className="block truncate text-xs text-gray-500">{h.email || "No email"}</span>
                </button>
              ))}
            </>
          )}
        </div>
      )}

      <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} placeholder="Subject" className={field} />
      <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={5000} rows={8} placeholder="Write your message…" className={field} />

      <div className="flex flex-wrap gap-5 text-sm text-brand-navy">
        <label className="flex items-center gap-2"><input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} className="h-4 w-4" /> Email</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={inApp} onChange={(e) => setInApp(e.target.checked)} className="h-4 w-4" /> In-app notification</label>
      </div>

      <button
        type="button"
        onClick={send}
        disabled={!ready || sending}
        className="press flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-gold font-bold text-brand-navy disabled:opacity-50"
      >
        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        {audience === "all" ? "Send to all vendors" : "Send to vendor"}
      </button>
    </main>
  );
}
