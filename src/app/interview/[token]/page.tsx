"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock3, LockKeyhole, Loader2, ShieldCheck } from "lucide-react";

type Question = { key: string; prompt: string; guidance: string };
type InterviewData = {
  applicant: { firstName: string; role: string };
  status: string;
  submittedAt: string | null;
  questions: Question[];
  answers: { question_key: string; answer: string }[];
};

export default function CandidateInterviewPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const [data, setData] = useState<InterviewData | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/interview/" + encodeURIComponent(token), { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "This interview link is unavailable.");
      setData(json);
      const initial: Record<string, string> = {};
      for (const item of json.answers || []) initial[item.question_key] = item.answer;
      setAnswers(initial);
      setStarted(json.status === "in_progress" || json.status === "submitted");
      setSubmitted(json.status === "submitted");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to load this interview."); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { void load(); }, [load]);
  const current = data?.questions[step];
  const progress = data?.questions.length ? Math.round(((step + (answers[current?.key || ""]?.trim() ? 1 : 0)) / data.questions.length) * 100) : 0;

  const start = async () => {
    setSaving(true); setError("");
    try {
      const res = await fetch("/api/interview/" + encodeURIComponent(token), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "start" }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not start.");
      setStarted(true);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not start the interview."); }
    finally { setSaving(false); }
  };

  const save = async (action: "save" | "submit") => {
    if (!data) return false;
    setSaving(true); setError("");
    try {
      const payload = data.questions.map((q) => ({ questionKey: q.key, answer: answers[q.key] || "" })).filter((a) => a.answer.trim());
      const res = await fetch("/api/interview/" + encodeURIComponent(token), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, answers: payload }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "We couldn't save your response.");
      if (action === "submit") setSubmitted(true);
      return true;
    } catch (err) { setError(err instanceof Error ? err.message : "We couldn't save your response."); return false; }
    finally { setSaving(false); }
  };

  const next = async () => {
    if (!current || !answers[current.key]?.trim()) { setError("Please answer this question before continuing."); return; }
    if (await save("save")) { setError(""); setStep((v) => Math.min(v + 1, (data?.questions.length || 1) - 1)); }
  };
  const finish = async () => {
    if (!data || data.questions.some((q) => !answers[q.key]?.trim())) { setError("Please complete every question before submitting."); return; }
    await save("submit");
  };

  if (loading) return <main className="min-h-screen bg-[#F5F5F7] flex items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-[#102B50]" /></main>;
  if (error && !data) return <main className="min-h-screen bg-[#F5F5F7] px-5 flex items-center justify-center"><section className="max-w-lg w-full bg-white rounded-3xl p-8 shadow-sm text-center"><div className="mx-auto mb-5 h-14 w-14 rounded-2xl bg-red-50 text-red-600 grid place-items-center"><LockKeyhole /></div><h1 className="text-2xl font-semibold text-[#1D1D1F]">Interview link unavailable</h1><p className="mt-3 text-[#6E6E73] leading-7">{error}</p><a href="mailto:careers@dbmart.ng" className="inline-flex mt-6 font-semibold text-[#102B50]">Contact recruitment</a></section></main>;
  if (submitted) return <main className="min-h-screen bg-[#F5F5F7] px-5 py-12 flex items-center justify-center"><section className="max-w-xl w-full bg-white rounded-[30px] p-8 sm:p-12 shadow-sm text-center"><div className="mx-auto mb-6 h-16 w-16 rounded-2xl bg-emerald-50 text-emerald-600 grid place-items-center"><CheckCircle2 size={32} /></div><p className="text-xs font-bold tracking-[.18em] uppercase text-[#8A6A28]">DBMart Nigeria · Careers</p><h1 className="mt-4 text-3xl font-semibold tracking-tight text-[#1D1D1F]">Interview submitted.</h1><p className="mt-4 text-[#6E6E73] leading-7">Thank you, {data?.applicant.firstName}. Your responses have been securely received by our recruitment team. We’ll contact you by email with an update.</p><p className="mt-8 text-sm text-[#86868B]">You can now close this page.</p></section></main>;

  return <main className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F]">
    <header className="border-b border-black/[.06] bg-white/85 backdrop-blur-xl"><div className="mx-auto max-w-5xl px-5 h-[72px] flex items-center justify-between"><a href="https://www.dbmart.ng" className="font-semibold tracking-tight text-lg">DBMart <span className="text-[#B78019]">Nigeria</span></a><div className="flex items-center gap-2 text-xs font-medium text-[#6E6E73]"><ShieldCheck size={15}/> Private interview</div></div></header>
    <div className="mx-auto max-w-5xl px-5 py-10 sm:py-16"><div className="max-w-3xl mx-auto">
      <div className="flex items-center gap-2 text-xs uppercase tracking-[.18em] font-semibold text-[#9A742F]"><span className="h-1.5 w-1.5 rounded-full bg-[#B78019]"/> DBMart recruitment</div>
      <h1 className="mt-4 text-3xl sm:text-5xl font-semibold tracking-[-.04em] leading-tight">A conversation about the work you could do.</h1>
      <p className="mt-4 text-base sm:text-lg text-[#6E6E73] leading-7">Hello {data?.applicant.firstName}. We’re glad you’re considering DBMart. This is your guided interview for <strong className="text-[#1D1D1F]">{data?.applicant.role}</strong>.</p>
      {!started ? <section className="mt-9 bg-white rounded-[28px] p-6 sm:p-9 shadow-[0_12px_50px_rgba(16,43,80,.06)] border border-black/[.04]">
        <h2 className="text-xl font-semibold">Before you begin</h2><p className="mt-2 text-sm text-[#6E6E73] leading-6">You’ll answer ten thoughtful questions about your experience, judgement, collaboration and approach to the role. This is not a speed test. Take a moment to think, and answer in your own words.</p>
        <div className="grid sm:grid-cols-3 gap-3 mt-7">
          <div className="rounded-2xl bg-[#F5F5F7] p-4"><Clock3 className="text-[#8A6A28]" size={18}/><p className="mt-3 text-sm font-semibold">20–30 minutes</p><p className="mt-1 text-xs text-[#86868B]">Estimated time</p></div>
          <div className="rounded-2xl bg-[#F5F5F7] p-4"><Check className="text-[#8A6A28]" size={18}/><p className="mt-3 text-sm font-semibold">10 questions</p><p className="mt-1 text-xs text-[#86868B]">One at a time</p></div>
          <div className="rounded-2xl bg-[#F5F5F7] p-4"><LockKeyhole className="text-[#8A6A28]" size={18}/><p className="mt-3 text-sm font-semibold">Private link</p><p className="mt-1 text-xs text-[#86868B]">Expires in 7 days</p></div>
        </div>
        <div className="mt-6 rounded-2xl border border-[#E7E7EA] p-4 text-sm text-[#6E6E73] leading-6"><strong className="text-[#1D1D1F]">A few things to know.</strong> Your progress is saved as you move between questions. Your answers are shared only with authorised DBMart recruitment administrators. We assess role-related examples and evidence, not your accent or appearance. If you need an adjustment, email <a className="underline text-[#102B50]" href="mailto:careers@dbmart.ng">careers@dbmart.ng</a>.</div>
        <button onClick={start} disabled={saving} className="mt-8 w-full sm:w-auto rounded-full bg-[#102B50] px-8 py-4 text-white font-semibold hover:bg-[#173C6C] disabled:opacity-60 inline-flex items-center justify-center gap-2">{saving ? <Loader2 className="animate-spin" size={18}/> : null}Begin interview <ArrowRight size={17}/></button>
      </section> : <section className="mt-9 bg-white rounded-[28px] p-6 sm:p-9 shadow-[0_12px_50px_rgba(16,43,80,.06)] border border-black/[.04]">
        <div className="flex justify-between items-center gap-4 text-xs text-[#86868B]"><span>QUESTION {step + 1} OF {data?.questions.length}</span><span>{progress}% complete</span></div>
        <div className="mt-3 h-1.5 bg-[#F0F0F2] rounded-full overflow-hidden"><div className="h-full bg-[#B78019] rounded-full transition-all" style={{ width: progress + "%" }}/></div>
        <div className="mt-9 text-xs font-semibold tracking-[.16em] uppercase text-[#9A742F]">Your perspective</div><h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight leading-snug">{current?.prompt}</h2><p className="mt-3 text-sm text-[#86868B] leading-6">{current?.guidance}</p>
        <textarea value={answers[current?.key || ""] || ""} onChange={(e) => setAnswers((prev) => ({ ...prev, [current?.key || ""]: e.target.value }))} rows={8} maxLength={5000} placeholder="Take your time. Write your answer here..." className="mt-7 w-full min-h-52 rounded-2xl border border-[#D2D2D7] bg-white px-5 py-4 text-base leading-7 outline-none transition focus:border-[#102B50] focus:ring-4 focus:ring-[#102B50]/10 resize-y"/>
        <div className="mt-2 flex justify-between text-xs text-[#86868B]"><span>Your answer is saved when you continue.</span><span>{(answers[current?.key || ""] || "").length}/5000</span></div>
        {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
        <div className="mt-8 flex items-center justify-between gap-3"><button onClick={() => { setError(""); setStep((v) => Math.max(0, v - 1)); }} disabled={step === 0 || saving} className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-[#6E6E73] hover:bg-[#F5F5F7] disabled:opacity-30"><ArrowLeft size={16}/>Back</button>
          {step < (data?.questions.length || 1) - 1 ? <button onClick={next} disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-[#102B50] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#173C6C] disabled:opacity-60">{saving ? <Loader2 className="animate-spin" size={17}/> : null}Save & continue <ArrowRight size={16}/></button> : <button onClick={finish} disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-[#102B50] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#173C6C] disabled:opacity-60">{saving ? <Loader2 className="animate-spin" size={17}/> : null}Submit interview <CheckCircle2 size={17}/></button>}
        </div>
      </section>}
      <p className="mt-8 text-center text-xs text-[#9A9AA0]">DBMart Nigeria · Recruitment experience · Need help? <a href="mailto:careers@dbmart.ng" className="underline">Contact us</a></p>
    </div></div>
  </main>;
}
