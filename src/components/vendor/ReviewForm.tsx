"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function ReviewForm({ vendorId }: { vendorId: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [body, setBody] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) return setError("Tap a star to rate this vendor.");
    setState("saving");
    setError("");
    const { data } = await createClient().auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      setNeedsSignIn(true);
      return setState("idle");
    }
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ vendorId, rating, body }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || "Could not save your review.");
      return setState("idle");
    }
    setState("done");
    router.refresh();
  };

  if (state === "done") {
    return <p className="mb-4 rounded-xl bg-green-50 p-4 text-sm font-semibold text-green-800">Thanks, your review is posted.</p>;
  }

  return (
    <form onSubmit={submit} className="mb-6 rounded-2xl border border-slate-200 bg-white p-5">
      <p className="mb-2 font-semibold text-brand-navy">Rate this vendor</p>
      <div className="mb-3 flex gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onMouseEnter={() => setHover(n)}
            onClick={() => setRating(n)}
            className="press grid h-11 w-11 place-items-center rounded-full"
          >
            <Star className={`h-7 w-7 transition-colors ${n <= (hover || rating) ? "fill-brand-gold text-brand-gold" : "text-slate-300"}`} />
          </button>
        ))}
      </div>
      <label htmlFor="review-body" className="sr-only">Your review</label>
      <textarea
        id="review-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={1500}
        rows={3}
        placeholder="What was it like to buy from them? (optional)"
        className="w-full rounded-xl border border-slate-300 p-3 text-sm"
      />
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
      {needsSignIn && (
        <p className="mt-2 text-sm">
          <Link href="/auth?redirect=/browse" className="font-semibold underline">Sign in as a buyer</Link> to leave a review.
        </p>
      )}
      <button disabled={state === "saving"} className="btn-gold mt-3 h-11 px-6 disabled:opacity-60">
        {state === "saving" ? "Posting…" : "Post review"}
      </button>
    </form>
  );
}
