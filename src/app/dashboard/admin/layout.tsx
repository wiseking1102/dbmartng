"use client";

import {
  LayoutDashboard, Users, Package, CreditCard, Shield, Megaphone, FileText, Settings,
  Flag, Mail, AlertTriangle, BarChart3, BadgeCheck, Tags, Repeat,
} from "lucide-react";
import GlassTabBar, { type TabItem } from "@/components/dashboard/GlassTabBar";
import { useAuth } from "@/hooks/useAuth";

const B = "/dashboard/admin";
const TABS: TabItem[] = [
  { href: B, label: "Home", icon: LayoutDashboard },
  { href: `${B}/vendors`, label: "Vendors", icon: Users },
  { href: `${B}/listings`, label: "Listings", icon: Package },
  { href: `${B}/payments`, label: "Payments", icon: CreditCard },
];
const MORE: TabItem[] = [
  { href: `${B}/categories`, label: "Categories", icon: Tags },
  { href: `${B}/subscriptions`, label: "Plans", icon: Repeat },
  { href: `${B}/reports`, label: "Reports", icon: Flag },
  { href: `${B}/badges`, label: "Badges", icon: BadgeCheck },
  { href: `${B}/messages`, label: "Messages", icon: Mail },
  { href: `${B}/ads`, label: "Ads", icon: Megaphone },
  { href: `${B}/jobs`, label: "Jobs", icon: FileText },
  { href: `${B}/alerts`, label: "Alerts", icon: AlertTriangle },
  { href: `${B}/analytics`, label: "Analytics", icon: BarChart3 },
  { href: `${B}/sub-admins`, label: "Sub-admins", icon: Shield },
  { href: `${B}/settings`, label: "Settings", icon: Settings },
];
const FULL_ADMIN_ONLY = new Set([`${B}/messages`, `${B}/sub-admins`, `${B}/settings`, `${B}/subscriptions`]);

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { role } = useAuth();
  const more = role === "admin" ? MORE : MORE.filter((m) => !FULL_ADMIN_ONLY.has(m.href));
  return (
    <>
      <div className="pb-28 md:pb-0">{children}</div>
      <GlassTabBar tabs={TABS} more={more} />
    </>
  );
}
