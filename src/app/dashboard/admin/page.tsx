"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Users, Package, CreditCard, Shield, Megaphone, FileText, Settings,
  Flag, Mail, AlertTriangle, BarChart3, BadgeCheck, LogOut, Search,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { useAuth } from "@/hooks/useAuth";

type AdminSearchResults = {
  vendors: { id: string; business_name: string; slug: string; city: string | null; state: string | null; is_verified: boolean }[];
  listings: { id: string; title: string; status: string; vendor_profiles: { business_name: string; slug: string } }[];
};

type Overview = {
  totalVendors?: number;
  activeListings?: number;
  pendingReviews?: number;
  openComplaints?: number;
};

const modules = [
  { href: "vendors", label: "Vendors", hint: "Approve and verify stores", icon: Users, permissions: ["vendors.view"] },
  { href: "categories", label: "Categories", hint: "Categories and subcategories", icon: Package },
  { href: "listings", label: "Listings", hint: "Review products and services", icon: Package, permissions: ["listings.view"] },
  { href: "payments", label: "Manual payments", hint: "Approve bank and OPay transfers", icon: CreditCard, permissions: ["payments.view"] },
  { href: "subscriptions", label: "Subscriptions", hint: "Vendor plans and revenue", icon: CreditCard },
  { href: "reports", label: "Reports and disputes", hint: "Complaints from buyers", icon: Flag, permissions: ["reports.view"] },
  { href: "badges", label: "Badges", hint: "Grant and remove badges", icon: BadgeCheck, permissions: ["vendors.view"] },
  { href: "ads", label: "Ads and sponsorship", hint: "Ad requests and company ads", icon: Megaphone, permissions: ["ads.view"] },
  { href: "jobs", label: "Job applications", hint: "Work With Us submissions", icon: FileText, permissions: ["jobs.view"] },
  { href: "messages", label: "Messages", hint: "Email or notify all vendors, or one", icon: Mail },
  { href: "sub-admins", label: "Sub-admins", hint: "Staff accounts and permissions", icon: Shield },
  { href: "alerts", label: "System alerts", hint: "Platform warnings", icon: AlertTriangle },
  { href: "analytics", label: "Analytics", hint: "Growth and revenue", icon: BarChart3, permissions: ["analytics.view"] },
  { href: "settings", label: "Settings", hint: "Pricing and platform controls", icon: Settings },
];

export default function AdminDashboardPage() {
  const { user, role, loading, signOut } = useAuth();
  const router = useRouter();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [permissionsLoaded, setPermissionsLoaded] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<AdminSearchResults | null>(null);
  const isAdmin = role === "admin" || role === "sub_admin";
  const canViewAnalytics = role === "admin" || permissions.includes("analytics.view");
  const visibleModules = modules.filter((module) =>
    role === "admin" || !!module.permissions?.some((permission) => permissions.includes(permission))
  );

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) router.replace("/auth?redirect=/dashboard/admin");
  }, [user, isAdmin, loading, router]);

  useEffect(() => {
    setPermissions([]);
    setPermissionsLoaded(false);
    if (!user || !isAdmin) return;
    let active = true;
    fetch("/api/admin/permissions", { cache: "no-store" })
      .then(async (response) => {
        const json = await response.json().catch(() => ({}));
        if (!response.ok || !json.success) throw new Error(json.error || "Could not load admin permissions.");
        if (active) setPermissions(Array.isArray(json.permissions) ? json.permissions : []);
      })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load admin permissions."); })
      .finally(() => { if (active) setPermissionsLoaded(true); });
    return () => { active = false; };
  }, [user?.id, role, isAdmin]);

  useEffect(() => {
    if (!user || !isAdmin || !permissionsLoaded || !canViewAnalytics) return;
    fetch("/api/admin/analytics", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setOverview(json.data.overview);
        else setError(json.error || "Could not load the numbers. Refresh to try again.");
      })
      .catch(() => setError("Could not reach the server. Check your connection and refresh."));
  }, [user, isAdmin, permissionsLoaded, canViewAnalytics]);

  const handleSearch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (searchTerm.trim().length < 2) {
      setSearchError("Enter at least 2 letters or numbers to search.");
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const response = await fetch(`/api/admin/search?q=${encodeURIComponent(searchTerm.trim())}`, { cache: "no-store" });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.success) throw new Error(json.error || "Search failed.");
      setSearchResults(json.data);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Search failed.");
      setSearchResults(null);
    } finally {
      setSearching(false);
    }
  };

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

          <form onSubmit={handleSearch} className="mb-6 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <label htmlFor="admin-global-search" className="mb-2 block text-sm font-semibold text-brand-ink">Search DBMart</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input id="admin-global-search" type="search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search vendor names, locations and listing titles" className="w-full rounded-xl border border-gray-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-brand-gold focus:ring-2 focus:ring-brand-gold/20" />
              </div>
              <button type="submit" disabled={searching} className="rounded-xl bg-brand-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-navy disabled:opacity-60">{searching ? "Searching…" : "Search"}</button>
            </div>
            {searchError && <p role="alert" className="mt-2 text-sm text-red-700">{searchError}</p>}
          </form>

          {searchResults && (
            <section className="mb-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="font-bold text-brand-ink">Search results for “{searchTerm.trim()}”</h2>
                <button type="button" onClick={() => { setSearchResults(null); setSearchTerm(""); setSearchError(null); }} className="text-sm font-semibold text-gray-500 hover:text-brand-navy">Clear</button>
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-brand-navy">Vendors ({searchResults.vendors.length})</h3>
                  {searchResults.vendors.length ? searchResults.vendors.map((vendor) => (
                    <Link key={vendor.id} href={`/dashboard/admin/vendors?q=${encodeURIComponent(vendor.business_name)}`} className="mb-2 block rounded-xl border border-gray-100 p-3 hover:border-brand-gold">
                      <span className="block font-semibold text-brand-ink">{vendor.business_name}</span>
                      <span className="text-xs text-gray-500">{[vendor.city, vendor.state].filter(Boolean).join(", ") || "Location not supplied"} · {vendor.is_verified ? "Verified" : "Awaiting verification"}</span>
                    </Link>
                  )) : <p className="text-sm text-gray-500">No matching vendors, or you do not have vendor-view access.</p>}
                </div>
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-brand-navy">Listings ({searchResults.listings.length})</h3>
                  {searchResults.listings.length ? searchResults.listings.map((listing) => (
                    <Link key={listing.id} href={`/dashboard/admin/listings?q=${encodeURIComponent(listing.title)}`} className="mb-2 block rounded-xl border border-gray-100 p-3 hover:border-brand-gold">
                      <span className="block font-semibold text-brand-ink">{listing.title}</span>
                      <span className="text-xs text-gray-500">{listing.vendor_profiles?.business_name || "Vendor"} · {listing.status.replace(/_/g, " ")}</span>
                    </Link>
                  )) : <p className="text-sm text-gray-500">No matching listings, or you do not have listing-view access.</p>}
                </div>
              </div>
            </section>
          )}

          {canViewAnalytics && (
            <dl className="mb-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/15 lg:grid-cols-4">
              {figures.map((f) => (
                <Link key={f.label} href={`/dashboard/admin/${f.href}`} className="flex flex-col-reverse bg-brand-ink p-5 text-white hover:bg-brand-navy">
                  <dt className="text-sm text-slate-300">{f.label}</dt>
                  <dd className="font-display text-3xl font-bold text-brand-gold">{f.value ?? "–"}</dd>
                </Link>
              ))}
            </dl>
          )}

          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleModules.map((m) => (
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
