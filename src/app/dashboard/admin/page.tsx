"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Users, Package, CreditCard, Shield, Megaphone, FileText, Settings,
  Flag, Mail, AlertTriangle, BarChart3, BadgeCheck, LogOut,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { useAuth } from "@/hooks/useAuth";

type Overview = {
  totalVendors?: number;
  activeListings?: number;
  pendingReviews?: number;
  openComplaints?: number;
};

const modules = [
  { href: "vendors", label: "Vendors", hint: "Approve and verify stores", icon: Users },
  { href: "categories", label: "Categories", hint: "Categories and subcategories", icon: Package },
  { href: "listings", label: "Listings", hint: "Review products and services", icon: Package },
  { href: "payments", label: "Manual payments", hint: "Approve bank and OPay transfers", icon: CreditCard },
  { href: "subscriptions", label: "Subscriptions", hint: "Vendor plans and revenue", icon: CreditCard },
  { href: "reports", label: "Reports and disputes", hint: "Complaints from buyers", icon: Flag },
  { href: "badges", label: "Badges", hint: "Grant and remove badges", icon: BadgeCheck },
  { href: "ads", label: "Ads and sponsorship", hint: "Ad requests and company ads", icon: Megaphone },
  { href: "jobs", label: "Job applications", hint: "Work With Us submissions", icon: FileText },
  { href: "messages", label: "Messages", hint: "Email or notify all vendors, or one", icon: Mail },
  { href: "sub-admins", label: "Sub-admins", hint: "Staff accounts and permissions", icon: Shield },
  { href: "alerts", label: "System alerts", hint: "Platform warnings", icon: AlertTriangle },
  { href: "analytics", label: "Analytics", hint: "Growth and revenue", icon: BarChart3 },
  { href: "settings", label: "Settings", hint: "Pricing and platform controls", icon: Settings },
];

export default function AdminDashboardPage() {
  const { user, role, loading, signOut } = useAuth();
  const router = useRouter();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = role === "admin" || role === "sub_admin";

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) router.replace("/auth?redirect=/dashboard/admin");
  }, [user, isAdmin, loading, router]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    fetch("/api/admin/analytics")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setOverview(json.data.overview);
        else setError(json.error || "Could not load the numbers. Refresh to try again.");
      })
      .catch(() => setError("Could not reach the server. Check your connection and refresh."));
  }, [user, isAdmin]);

  if (loading || !user || !isAdmin) {
    return <main className="flex min-h-screen items-center justify-center text-brand-ink">Loading admin…</main>;
  }

  const figures = [
    { label: "Vendors", value: overview?.totalVendors, href: "vendors" },
    { label: "Live listings", value: overview?.activeListings, href: "listings" },
    { label: "Waiting for review", value: overview?.pendingReviews, href: "listings" },
    { label: "Open complaints", value: overview?.openComplaints, href: "reports" },
  ];

  return (
    <>
      <Header />
      <main className="min-h-screen bg-surface-secondary pb-16 pt-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h1 className="font-display text-2xl font-bold text-brand-ink">Admin</h1>
            <button onClick={signOut} className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-accent-error">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>

          {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

          <dl className="mb-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/15 lg:grid-cols-4">
            {figures.map((f) => (
              <Link key={f.label} href={`/dashboard/admin/${f.href}`} className="flex flex-col-reverse bg-brand-ink p-5 text-white hover:bg-brand-navy">
                <dt className="text-sm text-slate-300">{f.label}</dt>
                <dd className="font-display text-3xl font-bold text-brand-gold">{f.value ?? "–"}</dd>
              </Link>
            ))}
          </dl>

          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {modules.filter((m) => role === "admin" || !["subscriptions", "messages", "sub-admins", "settings"].includes(m.href)).map((m) => (
              <li key={m.href}>
                <Link href={`/dashboard/admin/${m.href}`} className="glass flex h-full items-center gap-4 rounded-xl p-4 hover:!border-brand-gold">
                  <m.icon className="h-6 w-6 shrink-0 text-brand-navy" />
                  <span>
                    <span className="block font-bold text-brand-ink">{m.label}</span>
                    <span className="block text-sm text-slate-600">{m.hint}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </>
  );
}
