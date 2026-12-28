"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import StaggerEntrance from "@/components/animations/StaggerEntrance";
import { FileText, Search, CheckCircle, XCircle, Loader2, ArrowLeft, Eye, RefreshCw, Mail, Phone, User, Briefcase, Clock3, MessageSquareText } from "lucide-react";
import { toast } from "sonner";

interface Interview {
  id: string;
  status: "invited" | "in_progress" | "submitted" | "expired" | "revoked";
  expires_at: string;
  started_at: string | null;
  submitted_at: string | null;
  job_interview_responses: { id: string; question_text: string; answer: string; position: number }[];
}
interface JobApplication {
  id: string; full_name: string; email: string; phone: string | null; role_interest: string;
  pitch: string | null; status: "pending" | "reviewed" | "invited" | "rejected";
  reviewed_by: string | null; created_at: string; interview: Interview | null;
}
type StatusTab = "pending" | "reviewed" | "invited" | "rejected" | "all";
const ROLE_LABELS: Record<string, string> = {
  community: "Community & Vendor Success Manager", content: "Content & Social Media Associate",
  developer: "Junior Full-Stack Developer", qa: "Quality Assurance Associate", other: "Other / Not listed",
};

export default function AdminJobsPage() {
  const { user, role, loading } = useAuth();
  const router = useRouter();
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [loadingApps, setLoadingApps] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusTab>("pending");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchApplications = useCallback(async () => {
    if (!user) return;
    try {
      setLoadingApps(true);
      const res = await fetch("/api/admin/jobs?status=" + statusFilter);
      const result = await res.json();
      if (result.success) setApplications(result.data);
      else toast.error(result.error || "Failed to load applications");
    } catch { toast.error("Failed to load applications"); }
    finally { setLoadingApps(false); }
  }, [user, statusFilter]);

  useEffect(() => {
    if (!loading && (!user || (role !== "admin" && role !== "sub_admin"))) router.push("/auth");
  }, [user, role, loading, router]);
  useEffect(() => {
    if (user && (role === "admin" || role === "sub_admin")) fetchApplications();
  }, [user, role, fetchApplications]);

  const handleAction = async (applicationId: string, action: "reviewed" | "invited" | "rejected") => {
    setActionLoading(applicationId);
    try {
      const res = await fetch("/api/admin/jobs", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ applicationId, action }) });
      const result = await res.json();
      if (result.success) {
        toast.success(action === "invited" ? "Interview invitation sent" : action === "reviewed" ? "Marked as reviewed" : "Application rejected");
        await fetchApplications();
      } else toast.error(result.error || "Action failed");
    } catch { toast.error("Something went wrong"); }
    finally { setActionLoading(null); }
  };

  const filteredApps = applications.filter((a) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return a.full_name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q) || (a.role_interest && a.role_interest.toLowerCase().includes(q));
  });
  const tabs: { key: StatusTab; label: string; icon: typeof Eye }[] = [
    { key: "pending", label: "Pending", icon: Eye }, { key: "reviewed", label: "Reviewed", icon: CheckCircle },
    { key: "invited", label: "Interview stage", icon: User }, { key: "rejected", label: "Rejected", icon: XCircle }, { key: "all", label: "All", icon: FileText },
  ];

  if (loading) return <><Header/><div className="pt-20 min-h-screen flex items-center justify-center"><div className="animate-pulse-soft text-brand-navy font-semibold">Loading admin panel...</div></div></>;
  return <><Header/><main className="pt-20 min-h-screen bg-surface-secondary"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8"><StaggerEntrance>
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8"><div><div className="flex items-center gap-2 mb-1"><Link href="/dashboard/admin/jobs" className="text-gray-400 hover:text-brand-navy"><ArrowLeft className="h-4 w-4"/></Link><h1 className="text-2xl sm:text-3xl font-bold text-brand-navy font-display">Recruitment</h1></div><p className="text-gray-500">Applications, interview invitations and submitted responses</p></div><Button variant="outline" size="sm" onClick={fetchApplications}><RefreshCw className={"h-4 w-4 " + (loadingApps ? "animate-spin" : "")}/>Refresh</Button></div>
    <div className="mb-5"><Link href="/dashboard/admin/jobs/workflow" className="inline-flex items-center gap-2 rounded-xl bg-brand-navy px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"><Briefcase className="h-4 w-4"/>Open full recruitment workflow</Link></div>
    <div className="flex flex-wrap gap-2 mb-6">{tabs.map((tab) => <Button key={tab.key} variant={statusFilter === tab.key ? "primary" : "outline"} size="sm" onClick={() => setStatusFilter(tab.key)}><tab.icon className="h-4 w-4"/>{tab.label}</Button>)}</div>
    <div className="relative mb-6"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"/><input type="text" placeholder="Search by name, email, or role..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-gold/30 focus:border-brand-gold"/></div>
    {loadingApps ? <div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-brand-gold"/></div> : filteredApps.length === 0 ? <div className="glass rounded-2xl p-12 text-center"><FileText className="h-12 w-12 mx-auto text-gray-300 mb-4"/><h3 className="text-lg font-semibold text-brand-navy mb-1">No applications found</h3></div> : <div className="space-y-4">
      {filteredApps.map((app) => <article key={app.id} className="glass rounded-2xl p-5 sm:p-6 hover:shadow-md transition-shadow">
        <div className="flex flex-col lg:flex-row gap-4"><div className="flex-1 min-w-0"><div className="flex items-start gap-3 mb-2"><div className="w-10 h-10 rounded-xl bg-brand-navy/5 flex items-center justify-center shrink-0"><User className="h-5 w-5 text-brand-navy"/></div><div className="min-w-0"><h3 className="font-bold text-brand-navy">{app.full_name}</h3><div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-500"><span className="inline-flex items-center gap-1"><Mail className="h-3 w-3"/>{app.email}</span>{app.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3"/>{app.phone}</span>}<span className="inline-flex items-center gap-1"><Briefcase className="h-3 w-3"/>{ROLE_LABELS[app.role_interest] || app.role_interest}</span></div></div></div>
          {app.pitch && <p className="text-sm text-gray-600 mt-3 bg-gray-50 rounded-xl p-3 whitespace-pre-wrap">{app.pitch}</p>}
          {app.interview && <div className="mt-4 rounded-xl border border-gray-200 bg-white/80 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2 font-semibold text-brand-navy"><MessageSquareText className="h-4 w-4"/>Interview session</div><span className={"text-xs font-semibold px-2.5 py-1 rounded-full " + (app.interview.status === "submitted" ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-blue-700")}>{app.interview.status.replace("_", " ")}</span></div><div className="mt-2 flex flex-wrap gap-4 text-xs text-gray-500">{app.interview.started_at && <span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3"/>Started {new Date(app.interview.started_at).toLocaleString()}</span>}{app.interview.submitted_at && <span>Submitted {new Date(app.interview.submitted_at).toLocaleString()}</span>}<span>Link expires {new Date(app.interview.expires_at).toLocaleDateString()}</span></div>
            {app.interview.status === "submitted" ? <div className="mt-4 space-y-3">{app.interview.job_interview_responses.map((answer) => <div key={answer.id} className="border-t border-gray-100 pt-3"><p className="text-sm font-semibold text-brand-navy">{answer.position + 1}. {answer.question_text}</p><p className="mt-2 text-sm leading-6 text-gray-700 whitespace-pre-wrap">{answer.answer}</p></div>)}</div> : <p className="mt-3 text-sm text-gray-500">The candidate’s responses will appear here after submission.</p>}
          </div>}
        </div><div className="flex flex-row lg:flex-col items-center lg:items-end gap-2 shrink-0"><span className={"text-xs font-semibold px-2.5 py-1 rounded-full " + (app.status === "pending" ? "bg-amber-50 text-amber-700" : app.status === "reviewed" ? "bg-blue-50 text-blue-700" : app.status === "invited" ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500")}>{app.status}</span>
          {role === "admin" && app.status !== "rejected" && app.status !== "invited" && <div className="flex gap-2"><Button variant="primary" size="sm" onClick={() => handleAction(app.id, "invited")} disabled={actionLoading === app.id}>{actionLoading === app.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Mail className="h-4 w-4"/>}Review &amp; Invite</Button></div>}
          {role === "admin" && app.status !== "rejected" && app.status !== "invited" && <Button variant="danger" size="sm" onClick={() => handleAction(app.id, "rejected")} disabled={actionLoading === app.id}><XCircle className="h-4 w-4"/>Reject</Button>}
        </div></div>
      </article>)}
    </div>}
  </StaggerEntrance></div></main></>;
}
