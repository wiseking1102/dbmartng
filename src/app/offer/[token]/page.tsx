"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Loader2, ShieldCheck, XCircle } from "lucide-react";

type Offer = { candidateName:string; roleTitle:string; employmentType:string; compensationAmount:number; currency:string; compensationFrequency:string; offerTerms:string|null; startDate:string; expiresAt:string; status:string };

export default function CandidateOfferPage() {
  const params = useParams<{token:string}>();
  const token = params.token;
  const [offer,setOffer] = useState<Offer|null>(null);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [done,setDone] = useState("");
  useEffect(() => {
    fetch("/api/offer/" + encodeURIComponent(token)).then(r=>r.json()).then(x=>{
      if(x.success) { setOffer(x.data); if(x.data.status !== "pending") setDone(x.data.status); }
      else setError(x.error || "This offer is unavailable.");
    }).catch(()=>setError("We could not load this offer. Please try again."));
  },[token]);
  const respond = async (decision:"accepted"|"declined") => {
    if(decision === "declined" && !window.confirm("Are you sure you want to decline this employment offer?")) return;
    setBusy(true); setError("");
    try {
      const res=await fetch("/api/offer/"+encodeURIComponent(token),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({decision})});
      const data=await res.json();
      if(!res.ok) throw new Error(data.error || "Your response could not be saved.");
      setDone(decision);
    } catch(e) { setError(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  };
  return <main className="min-h-screen bg-[#f5f6f8] px-4 py-10 flex items-center justify-center">
    <section className="w-full max-w-xl rounded-3xl bg-white border border-gray-100 shadow-xl shadow-slate-900/5 p-6 sm:p-10">
      <div className="flex items-center gap-3 mb-8"><div className="h-11 w-11 rounded-2xl bg-[#102b4e] text-white grid place-items-center font-bold">D</div><div><p className="font-bold text-slate-900">DBMart <span className="text-amber-600">Nigeria</span></p><p className="text-xs text-slate-500">Candidate employment offer</p></div></div>
      {!offer && !error && <div className="py-12 text-center"><Loader2 className="h-7 w-7 animate-spin mx-auto text-amber-600"/></div>}
      {error && <div className="rounded-xl bg-red-50 text-red-700 p-4 text-sm">{error}</div>}
      {offer && <><p className="text-xs font-semibold uppercase tracking-[.18em] text-amber-700 mb-2">Formal offer</p><h1 className="text-3xl font-bold tracking-tight text-slate-950 mb-2">Congratulations, {offer.candidateName.split(" ")[0]}.</h1><p className="text-slate-600 mb-7">DBMart Nigeria is pleased to offer you a position on our team. Review the details below before responding.</p>
        <div className="rounded-2xl bg-slate-50 border border-slate-100 p-5 space-y-4">
          <div><p className="text-xs text-slate-500">Position</p><p className="font-semibold text-slate-900">{offer.roleTitle}</p></div>
          <div className="grid grid-cols-2 gap-4"><div><p className="text-xs text-slate-500">Employment type</p><p className="font-semibold text-slate-900">{offer.employmentType}</p></div><div><p className="text-xs text-slate-500">Proposed start date</p><p className="font-semibold text-slate-900">{new Date(offer.startDate+"T00:00:00").toLocaleDateString("en-NG",{dateStyle:"long"})}</p></div></div>
          <div><p className="text-xs text-slate-500">Compensation</p><p className="text-2xl font-bold text-slate-950">{offer.currency} {Number(offer.compensationAmount).toLocaleString("en-NG")} <span className="text-sm font-semibold">/ {offer.compensationFrequency}</span></p></div>
          {offer.offerTerms&&<div className="border-t border-slate-200 pt-4"><p className="text-xs text-slate-500">Additional offer terms</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{offer.offerTerms}</p></div>}
          <div><p className="text-xs text-slate-500">Respond by</p><p className="font-semibold text-slate-900">{new Date(offer.expiresAt).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</p></div>
        </div>
        {done ? <div className="mt-6 rounded-2xl bg-emerald-50 text-emerald-800 p-5"><CheckCircle2 className="h-6 w-6 mb-2"/><p className="font-semibold">{done === "accepted" ? "You have accepted the offer." : done === "declined" ? "You have declined the offer." : "This offer has already been responded to."}</p><p className="text-sm mt-1">The DBMart recruitment team has been notified. Please check your email for confirmation.</p></div> : <div className="mt-6"><div className="flex items-start gap-2 text-xs text-slate-500 mb-4"><ShieldCheck className="h-4 w-4 shrink-0"/>This private link is assigned to you. Contact careers@dbmart.ng if any offer detail needs clarification.</div><div className="flex flex-col sm:flex-row gap-3"><button disabled={busy} onClick={()=>respond("accepted")} className="flex-1 rounded-xl bg-[#102b4e] text-white py-3.5 font-semibold disabled:opacity-50">{busy?"Please wait":"Accept offer"}</button><button disabled={busy} onClick={()=>respond("declined")} className="flex-1 rounded-xl border border-slate-200 text-slate-700 py-3.5 font-semibold disabled:opacity-50">Decline offer</button></div></div>}
      </>}
      <p className="text-center text-xs text-slate-400 mt-9">DBMart Nigeria · Recruitment</p>
    </section>
  </main>;
}
