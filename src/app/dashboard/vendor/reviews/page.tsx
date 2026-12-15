"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import { Header } from "@/components/layout/header";
import { createClient } from "@/lib/supabase/client";

type Review = { id: string; rating: number; body: string | null; vendor_reply: string | null; created_at: string };

export default function VendorReviewsPage() {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");

  const call = async (init?: RequestInit) => {
    const { data } = await createClient().auth.getSession();
    return fetch("/api/reviews", {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
    });
  };

  useEffect(() => {
    call().then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setMsg(j.error || "Could not load reviews");
      else setReviews(j.data);
    });
  }, []);

  const reply = async (id: string) => {
    const res = await call({ method: "PATCH", body: JSON.stringify({ reviewId: id, reply: drafts[id] ?? "" }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(j.error || "Could not save your reply");
    setMsg("Reply saved");
    setReviews((rs) => rs?.map((r) => (r.id === id ? { ...r, vendor_reply: drafts[id]?.trim() || null } : r)) ?? rs);
  };

  return (
    <>
      <Header />
      <main className="min-h-screen bg-surface-secondary px-4 pb-16 pt-24">
        <div className="mx-auto max-w-3xl">
          <Link href="/dashboard/vendor" className="text-sm font-semibold underline">Dashboard</Link>
          <h1 className="section-title mt-2 mb-6">Reviews</h1>
          {msg && <p role="status" className="mb-4 text-sm font-semibold">{msg}</p>}
          {reviews?.length === 0 && <p className="rounded-2xl bg-white p-6 text-slate-600">No reviews yet. They appear here when buyers rate your store.</p>}
          <ul className="space-y-4">
            {reviews?.map((r) => (
              <li key={r.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-2 flex gap-1" aria-label={`${r.rating} out of 5`}>
                  {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`h-4 w-4 ${n <= r.rating ? "fill-brand-gold text-brand-gold" : "text-slate-300"}`} />)}
                </div>
                {r.body && <p className="mb-3 text-slate-700">{r.body}</p>}
                <label htmlFor={`reply-${r.id}`} className="sr-only">Your reply</label>
                <textarea id={`reply-${r.id}`} rows={2} maxLength={1000} placeholder="Write a public reply"
                  defaultValue={r.vendor_reply ?? ""} onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm" />
                <button onClick={() => reply(r.id)} className="btn-gold mt-2 h-10 px-5 text-sm">{r.vendor_reply ? "Update reply" : "Reply"}</button>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </>
  );
}
