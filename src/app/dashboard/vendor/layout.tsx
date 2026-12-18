"use client";

import { LayoutDashboard, Package, MessageSquare, BarChart3, CreditCard, Megaphone, Star, Settings, Crown } from "lucide-react";
import GlassTabBar, { type TabItem } from "@/components/dashboard/GlassTabBar";

const B = "/dashboard/vendor";
const TABS: TabItem[] = [
  { href: B, label: "Home", icon: LayoutDashboard },
  { href: `${B}/listings`, label: "Listings", icon: Package },
  { href: `${B}/messages`, label: "Messages", icon: MessageSquare },
  { href: `${B}/analytics`, label: "Analytics", icon: BarChart3 },
];
const MORE: TabItem[] = [
  { href: `${B}/promotions`, label: "Promote", icon: Megaphone },
  { href: `${B}/reviews`, label: "Reviews", icon: Star },
  { href: `${B}/subscription`, label: "Plan", icon: Crown },
  { href: `${B}/billing`, label: "Billing", icon: CreditCard },
  { href: `${B}/settings`, label: "Settings", icon: Settings },
];

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="pb-28 md:pb-0">{children}</div>
      <GlassTabBar tabs={TABS} more={MORE} />
    </>
  );
}
