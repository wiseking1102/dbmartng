"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Header } from "@/components/layout/header";
import { useAuth } from "@/hooks/useAuth";
import { createClient } from "@/lib/supabase/client";
import { formatNaira } from "@/lib/utils";

interface Sub {
  id: string;
  tier: string;
  status: string;
  price_paid: number | null;
  current_period_end: string | null;
  created_at: string;
  vendor: { business_name: string; slug: string } | null;
  user: { email: string | null; full_name: string | null } | null;
}

const FILTERS = ["all", "active", "trialing", "past_due", "cancelled", "expired"];

export default function AdminSubscriptionsPage() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const [rows, setRows] = useState<Sub[]>([]);
  const [summary, setSummary] = useState<{ total: number; active: number; revenue: number } | null>(null);
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data } = await createClient().auth.getSession();
    const res = await fetch(`/api/admin/subscriptions?status=${status}`, {
      headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` },
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) setError(json.error || "Could not load subscriptions");
    else { setRows(json.data || []); setSummary(json.summary); }
    setLoading(false);
  }, [status]);

  useEffect(() => { if (!authLoading && user && isAdmin) load(); }, [authLoading, user, isAdmin, load]);

  return (
    <>
      <Header />
      <main className="min-h-screen bg-surface-secondary pt-20">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <Link href="/dashboard/admin" className="mb-4 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-brand-navy"><ArrowLeft className="h-4 w-4" /> Admin</Link>
          <h1 className="font-display text-3xl font-extrabold text-brand-navy">Vendor subscriptions</h1>
          {summary && (
            <p className="mt-1 text-sm text-slate-500">{summary.active} active of {summary.total} shown. Active revenue {formatNaira(summary.revenue)}.</p>
          )}
          <div className="my-5 flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button key={f} onClick={() => setStatus(f)} className={`press rounded-full px-4 py-2 text-sm capitalize ${status === f ? "bg-brand-navy text-white" : "bg-white text-slate-600"}`}>{f.replace("_", " ")}</button>
            ))}
          </div>
          {loading ? (
            <div className="grid h-40 place-items-center"><Loader2 className="h-7 w-7 animate-spin text-brand-gold" /></div>
          ) : error ? (
            <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error} <button onClick={load} className="font-semibold underline">Retry</button></p>
          ) : rows.length === 0 ? (
            <p className="rounded-2xl bg-white p-8 text-center text-slate-500">No subscriptions match this filter.</p>
          ) : (
            <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-slate-100 text-slate-500"><tr><th className="p-4">Vendor</th><th>Plan</th><th>Status</th><th>Paid</th><th>Renews or ends</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b border-slate-50 last:border-0">
                      <td className="p-4"><p className="font-semibold text-brand-navy">{r.vendor?.business_name ?? "Unknown vendor"}</p><p className="text-xs text-slate-400">{r.user?.email}</p></td>
                      <td className="capitalize">{r.tier}</td>
                      <td><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize">{r.status.replace("_", " ")}</span></td>
                      <td>{r.price_paid ? formatNaira(Number(r.price_paid)) : "-"}</td>
                      <td>{r.current_period_end ? new Date(r.current_period_end).toLocaleDateString() : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
