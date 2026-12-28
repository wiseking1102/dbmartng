"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Header } from "@/components/layout/header";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, FileText, Loader2, Mail, RefreshCw, ShieldCheck, UserRound, Users } from "lucide-react";
import Link from "next/link";

type Task = {id:string;title:string;description:string|null;status:"todo"|"in_progress"|"done"|"blocked";assigned_to:string|null;due_date:string|null};
type App = {
 id:string;full_name:string;email:string;phone:string|null;role_interest:string;pitch:string|null;status:string;created_at:string;
 interview:any;review:any;finalInterview:any;offer:any;onboardingTasks:Task[];events:any[];
};
const input = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100";
const label = "block text-xs font-semibold text-slate-600 mb-1.5";
const button = "inline-flex items-center justify-center gap-2 rounded-xl bg-[#102b4e] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#183b66] disabled:opacity-50";
const criteria = [
 ["communication","Communication and clarity"],
 ["roleKnowledge","Role knowledge"],
 ["problemSolving","Problem-solving"],
 ["experience","Relevant experience"],
 ["professionalism","Professionalism"],
] as const;

function CandidateCard({app,onRefresh}:{app:App;onRefresh:()=>void}) {
 const [scores,setScores]=useState<Record<string,string>>({communication:String(app.review?.communication_score||3),roleKnowledge:String(app.review?.role_knowledge_score||3),problemSolving:String(app.review?.problem_solving_score||3),experience:String(app.review?.experience_score||3),professionalism:String(app.review?.professionalism_score||3)});
 const [recommendation,setRecommendation]=useState(app.review?.recommendation||"shortlisted");
 const [notes,setNotes]=useState(app.review?.notes||"");
 const [scheduledAt,setScheduledAt]=useState("");
 const [timezone,setTimezone]=useState("Africa/Lagos");
 const [meetingUrl,setMeetingUrl]=useState(app.finalInterview?.meeting_url||"");
 const [location,setLocation]=useState(app.finalInterview?.location||"");
 const [scheduleNotes,setScheduleNotes]=useState(app.finalInterview?.notes||"");
 const [roleTitle,setRoleTitle]=useState(app.role_interest);
 const [employmentType,setEmploymentType]=useState("Full-time");
 const [amount,setAmount]=useState("");
 const [frequency,setFrequency]=useState("Monthly");
 const [startDate,setStartDate]=useState("");
 const [expiresAt,setExpiresAt]=useState("");
 const [offerTerms,setOfferTerms]=useState("");
 const [reason,setReason]=useState("");
 const [busy,setBusy]=useState("");
 const [expanded,setExpanded]=useState(app.status==="interview_submitted"||app.status==="shortlisted"||app.status==="final_interview"||app.status==="offer_pending"||app.status==="onboarding");
 const send = async(action:string,extra:Record<string,unknown>={})=>{
   setBusy(action);
   try {
     const res=await fetch("/api/admin/jobs/workflow",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({applicationId:app.id,action,...extra})});
     const data=await res.json();
     if(!res.ok) throw new Error(data.error||"Action failed");
     if(data.warning) toast.warning(data.warning); else toast.success(data.message||"Saved successfully");
     onRefresh();
   } catch(e) {toast.error(e instanceof Error?e.message:"Something went wrong");}
   finally {setBusy("");}
 };
 const scoreAverage=criteria.reduce((sum,[key])=>sum+(Number(scores[key])||0),0)/5;
 const statusColor=app.status==="rejected"||app.status==="withdrawn"||app.status==="offer_declined"?"bg-rose-50 text-rose-700":app.status==="onboarding"||app.status==="hired"?"bg-emerald-50 text-emerald-700":app.status==="shortlisted"||app.status==="offer_pending"?"bg-amber-50 text-amber-800":"bg-blue-50 text-blue-700";
 return <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
  <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
   <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#102b4e]/5 text-[#102b4e]"><UserRound className="h-5 w-5"/></div>
   <div className="min-w-0 flex-1">
    <div className="flex flex-wrap items-center gap-2"><h2 className="font-bold text-slate-950">{app.full_name}</h2><span className={"rounded-full px-2.5 py-1 text-[11px] font-semibold "+statusColor}>{app.status.replaceAll("_"," ")}</span></div>
    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500"><span className="inline-flex items-center gap-1"><Mail className="h-3 w-3"/>{app.email}</span>{app.phone&&<span>{app.phone}</span>}<span>{app.role_interest}</span><span>Applied {new Date(app.created_at).toLocaleDateString("en-NG")}</span></div>
    {app.pitch&&<p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-600">{app.pitch}</p>}
    <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500"><span>Interview: {app.interview?.status||"not invited"}</span>{app.review&&<span>Score: {Number(app.review.overall_score).toFixed(1)}/5</span>}{app.finalInterview&&<span>Final interview: {new Date(app.finalInterview.scheduled_at).toLocaleString("en-NG")}</span>}{app.offer&&<span>Offer: {app.offer.status}</span>}</div>
   </div>
   <button onClick={()=>setExpanded(!expanded)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">{expanded?"Close":"Manage candidate"}</button>
  </div>
  {expanded&&<div className="border-t border-slate-100 bg-slate-50/70 p-5 space-y-6">
   {app.interview?.job_interview_responses?.length>0&&<section><h3 className="mb-3 font-semibold text-slate-900">Written interview responses</h3><div className="space-y-3">{app.interview.job_interview_responses.map((r:any)=><div key={r.id} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-sm font-semibold text-slate-800">{r.position+1}. {r.question_text}</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{r.answer}</p></div>)}</div></section>}
   {app.interview?.status==="submitted"&&<section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold text-slate-950">Interview evaluation</h3><p className="text-xs text-slate-500">Human review rubric. Score each area from 1 to 5.</p></div><span className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-bold text-slate-800">{scoreAverage.toFixed(1)} / 5</span></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{criteria.map(([key,title])=><label key={key}><span className={label}>{title}</span><select className={input} value={scores[key]} onChange={e=>setScores(s=>({...s,[key]:e.target.value}))}>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n} / 5</option>)}</select></label>)}</div>
    <div className="mt-3 grid gap-3 sm:grid-cols-2"><label><span className={label}>Recommendation</span><select className={input} value={recommendation} onChange={e=>setRecommendation(e.target.value)}><option value="shortlisted">Shortlist for final interview</option><option value="hold">Keep on hold</option><option value="rejected">Do not progress</option></select></label><label><span className={label}>Review notes</span><input className={input} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Evidence, strengths and concerns"/></label></div>
    <button className={button+" mt-4"} disabled={!!busy} onClick={()=>send("evaluate",{scores,recommendation,notes})}>{busy==="evaluate"&&<Loader2 className="h-4 w-4 animate-spin"/>}Save evaluation</button>
   </section>}
   {app.status==="shortlisted"||app.status==="final_interview"?<section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><h3 className="font-semibold text-slate-950">Final interview scheduling</h3><p className="mb-4 text-xs text-slate-500">Choose the date, time and meeting details. The candidate is emailed after saving.</p>
    <div className="grid gap-3 sm:grid-cols-2"><label><span className={label}>Date and time</span><input type="datetime-local" className={input} value={scheduledAt} onChange={e=>setScheduledAt(e.target.value)}/></label><label><span className={label}>Timezone</span><select className={input} value={timezone} onChange={e=>setTimezone(e.target.value)}><option value="Africa/Lagos">Africa/Lagos (WAT)</option><option value="UTC">UTC</option></select></label><label><span className={label}>Meeting URL</span><input className={input} value={meetingUrl} onChange={e=>setMeetingUrl(e.target.value)} placeholder="https://meet.google.com/..."/></label><label><span className={label}>Physical location</span><input className={input} value={location} onChange={e=>setLocation(e.target.value)} placeholder="Office address or venue"/></label></div>
    <label className="mt-3 block"><span className={label}>Candidate instructions</span><textarea className={input} rows={2} value={scheduleNotes} onChange={e=>setScheduleNotes(e.target.value)} placeholder="Who they will meet, what to prepare, etc."/></label>
    <button className={button+" mt-4"} disabled={!!busy||!scheduledAt} onClick={()=>send("schedule_final",{scheduledAt:new Date(scheduledAt).toISOString(),timezone,meetingUrl,location,notes:scheduleNotes})}>{busy==="schedule_final"&&<Loader2 className="h-4 w-4 animate-spin"/>}Schedule and email candidate</button>
   </section>:null}
   {app.status==="final_interview"&&<section className="rounded-2xl border border-slate-200 bg-white p-4"><h3 className="font-semibold text-slate-900">Final interview outcome</h3><p className="text-xs text-slate-500 mb-3">Record completion or cancel a scheduled interview in the timeline.</p><div className="flex flex-wrap gap-2"><button className="rounded-xl border border-slate-200 px-3 py-2 text-sm" disabled={!!busy} onClick={()=>send("update_final_status",{status:"completed"})}>Mark completed</button><button className="rounded-xl border border-slate-200 px-3 py-2 text-sm" disabled={!!busy} onClick={()=>send("update_final_status",{status:"cancelled"})}>Cancel interview</button></div></section>}
   {(app.status==="final_interview"||app.status==="shortlisted")&&<section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><h3 className="font-semibold text-slate-950">Prepare employment offer</h3><p className="mb-4 text-xs text-slate-500">Offer emails include a private link for the candidate to accept or decline.</p><div className="grid gap-3 sm:grid-cols-2"><label><span className={label}>Position title</span><input className={input} value={roleTitle} onChange={e=>setRoleTitle(e.target.value)}/></label><label><span className={label}>Employment type</span><select className={input} value={employmentType} onChange={e=>setEmploymentType(e.target.value)}><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Internship</option><option>Fixed-term</option></select></label><label><span className={label}>Compensation (NGN)</span><input type="number" min="0" className={input} value={amount} onChange={e=>setAmount(e.target.value)} placeholder="e.g. 150000"/></label><label><span className={label}>Payment frequency</span><select className={input} value={frequency} onChange={e=>setFrequency(e.target.value)}><option>Monthly</option><option>Weekly</option><option>Annually</option><option>One-time</option><option>To be agreed</option></select></label><label><span className={label}>Proposed start date</span><input type="date" className={input} value={startDate} onChange={e=>setStartDate(e.target.value)}/></label><label><span className={label}>Offer expiry (optional)</span><input type="datetime-local" className={input} value={expiresAt} onChange={e=>setExpiresAt(e.target.value)}/></label></div><label className="mt-3 block"><span className={label}>Additional written terms</span><textarea className={input} rows={3} value={offerTerms} onChange={e=>setOfferTerms(e.target.value)} placeholder="Responsibilities, working hours, payment details, probation or other agreed terms"/></label>
    <button className={button+" mt-4"} disabled={!!busy||!amount||!startDate} onClick={()=>send("send_offer",{roleTitle,employmentType,compensationAmount:amount,compensationFrequency:frequency,startDate,expiresAt:expiresAt?new Date(expiresAt).toISOString():null,offerTerms})}>{busy==="send_offer"&&<Loader2 className="h-4 w-4 animate-spin"/>}Send employment offer</button></section>}
   {app.offer&&<section className="rounded-2xl border border-slate-200 bg-white p-4"><h3 className="font-semibold text-slate-900">Offer status</h3><p className="mt-1 text-sm text-slate-600">{app.offer.status} · {app.offer.role_title} · ₦{Number(app.offer.compensation_amount).toLocaleString("en-NG")} · starts {app.offer.start_date}</p></section>}
   {app.status==="onboarding"||app.status==="hired"?<section className="rounded-2xl border border-slate-200 bg-white p-4"><h3 className="font-semibold text-slate-950">Onboarding checklist</h3><p className="mb-3 text-xs text-slate-500">Assign owners and update progress. Completing every task marks the candidate as hired.</p><div className="space-y-3">{app.onboardingTasks.map(task=><div key={task.id} className="rounded-xl border border-slate-100 p-3"><div className="font-medium text-sm text-slate-800">{task.title}</div><p className="text-xs text-slate-500 mt-1">{task.description}</p><div className="mt-2 grid gap-2 sm:grid-cols-3"><select className={input} value={task.status} onChange={e=>send("update_task",{taskId:task.id,status:e.target.value,taskTitle:task.title})}><option value="todo">To do</option><option value="in_progress">In progress</option><option value="blocked">Blocked</option><option value="done">Done</option></select><input className={input} placeholder="Assigned to" defaultValue={task.assigned_to||""} onBlur={e=>send("update_task",{taskId:task.id,status:task.status,assignedTo:e.target.value,taskTitle:task.title})}/><input type="date" className={input} defaultValue={task.due_date||""} onBlur={e=>send("update_task",{taskId:task.id,status:task.status,dueDate:e.target.value||null,taskTitle:task.title})}/></div></div>)}</div></section>:null}
   {app.events?.length>0&&<section><h3 className="mb-3 font-semibold text-slate-900">Recruitment history</h3><div className="space-y-2">{app.events.map((event:any)=><div key={event.id} className="flex gap-3 text-xs text-slate-500"><Clock3 className="h-4 w-4 shrink-0"/><div><p className="font-semibold text-slate-700">{event.event_type.replaceAll("_"," ")}</p><p>{event.note||event.from_status+" → "+event.to_status}</p><p>{new Date(event.created_at).toLocaleString("en-NG")}</p></div></div>)}</div></section>}
   {!["rejected","withdrawn","offer_declined","hired"].includes(app.status)&&<section className="flex flex-wrap items-end gap-2 border-t border-slate-200 pt-4"><label className="min-w-[220px] flex-1"><span className={label}>Decision note (optional)</span><input className={input} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Reason or internal note"/></label><button className="rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700" disabled={!!busy} onClick={()=>{if(window.confirm("Reject this application and email the candidate?"))send("reject",{reason});}}>Reject candidate</button><button className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600" disabled={!!busy} onClick={()=>send("withdraw",{reason})}>Mark withdrawn</button></section>}
  </div>}
 </article>;
}

export default function RecruitmentWorkflowPage() {
 const {user,role,loading}=useAuth(); const router=useRouter();
 const [apps,setApps]=useState<App[]>([]); const [busy,setBusy]=useState(true); const [query,setQuery]=useState(""); const [filter,setFilter]=useState("all");
 const load=useCallback(async()=>{if(!user)return;setBusy(true);try{const r=await fetch("/api/admin/jobs/workflow");const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load recruitment");setApps(d.data||[]);}catch(e){toast.error(e instanceof Error?e.message:"Could not load recruitment");}finally{setBusy(false);}},[user]);
 useEffect(()=>{if(!loading&&(!user||(role!=="admin"&&role!=="sub_admin")))router.push("/auth");},[user,role,loading,router]);
 useEffect(()=>{if(user&&(role==="admin"||role==="sub_admin"))load();},[user,role,load]);
 const filtered=apps.filter(a=>(filter==="all"||a.status===filter)&&(!query||[a.full_name,a.email,a.role_interest].some(x=>x?.toLowerCase().includes(query.toLowerCase()))));
 const statuses=["all","pending","reviewed","invited","interview_submitted","interview_reviewed","shortlisted","final_interview","offer_pending","offer_declined","onboarding","hired","rejected","withdrawn"];
 if(loading)return <><Header/><div className="pt-28 text-center text-slate-500">Loading recruitment...</div></>;
 return <><Header/><main className="min-h-screen bg-[#f5f6f8] pt-24 pb-16"><div className="mx-auto max-w-6xl px-4 sm:px-6">
  <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><Link href="/dashboard/admin/jobs" className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900"><ArrowLeft className="h-4 w-4"/>Applications dashboard</Link><p className="text-xs font-bold uppercase tracking-[.2em] text-amber-700">DBMart Nigeria</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Recruitment workflow</h1><p className="mt-2 text-sm text-slate-500">Evaluate interviews, shortlist candidates, schedule final interviews, issue offers and manage onboarding.</p></div><button onClick={load} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"><RefreshCw className={"h-4 w-4 "+(busy?"animate-spin":"")}/>Refresh</button></div>
  <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4"><div className="rounded-2xl border border-slate-200 bg-white p-4"><Users className="h-4 w-4 text-slate-400"/><p className="mt-2 text-2xl font-bold">{apps.length}</p><p className="text-xs text-slate-500">Applicants</p></div><div className="rounded-2xl border border-slate-200 bg-white p-4"><FileText className="h-4 w-4 text-slate-400"/><p className="mt-2 text-2xl font-bold">{apps.filter(a=>a.interview?.status==="submitted").length}</p><p className="text-xs text-slate-500">Interviews submitted</p></div><div className="rounded-2xl border border-slate-200 bg-white p-4"><CalendarDays className="h-4 w-4 text-slate-400"/><p className="mt-2 text-2xl font-bold">{apps.filter(a=>a.status==="final_interview").length}</p><p className="text-xs text-slate-500">Final interviews</p></div><div className="rounded-2xl border border-slate-200 bg-white p-4"><CheckCircle2 className="h-4 w-4 text-slate-400"/><p className="mt-2 text-2xl font-bold">{apps.filter(a=>a.status==="onboarding"||a.status==="hired").length}</p><p className="text-xs text-slate-500">Onboarding / hired</p></div></div>
  <div className="mb-5 flex flex-col gap-3"><input className={input} placeholder="Search candidate, email or role..." value={query} onChange={e=>setQuery(e.target.value)}/><div className="flex gap-2 overflow-x-auto pb-1">{statuses.map(s=><button key={s} onClick={()=>setFilter(s)} className={"shrink-0 rounded-full px-3 py-2 text-xs font-semibold "+(filter===s?"bg-[#102b4e] text-white":"border border-slate-200 bg-white text-slate-600")}>{s==="all"?"All":s.replaceAll("_"," ")}</button>)}</div></div>
  {busy?<div className="py-20 text-center"><Loader2 className="mx-auto h-7 w-7 animate-spin text-amber-600"/></div>:filtered.length===0?<div className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-500">No candidates match this filter.</div>:<div className="space-y-4">{filtered.map(app=><CandidateCard key={app.id} app={app} onRefresh={load}/>)}</div>}
  <p className="mt-8 flex items-center justify-center gap-2 text-center text-xs text-slate-400"><ShieldCheck className="h-4 w-4"/>Recruitment records are restricted to authorised administrators.</p>
 </div></main></>;
}
