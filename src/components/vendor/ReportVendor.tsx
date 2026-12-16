"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

export default function ReportVendor({ vendorId }: { vendorId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { data } = await createClient().auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      setBusy(false);
      return toast.error("Sign in as a buyer to report a vendor.");
    }
    const res = await fetch("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ vendorId, reason }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast.error(json.error || "Could not submit your report.");
    toast.success("Report sent. Our team will review it.");
    setReason("");
    setOpen(false);
  };

  return (
    <div className="mt-8">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="press inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-slate-500 hover:bg-slate-100">
          <Flag className="h-4 w-4" /> Report this vendor
        </button>
      ) : (
        <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-5">
          <label htmlFor="complaint" className="mb-2 block font-semibold text-brand-navy">What went wrong?</label>
          <textarea
            id="complaint" value={reason} onChange={(e) => setReason(e.target.value)} rows={4} maxLength={2000} required
            className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold"
            placeholder="Describe the problem so our team can investigate."
          />
          <div className="mt-3 flex gap-2">
            <button disabled={busy || reason.trim().length < 10} className="btn-gold h-10 px-5 disabled:opacity-60">{busy ? "Sending..." : "Send report"}</button>
            <button type="button" onClick={() => setOpen(false)} className="press h-10 rounded-full px-4 text-sm text-slate-600">Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}
