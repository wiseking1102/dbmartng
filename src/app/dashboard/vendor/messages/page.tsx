"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, Loader2 } from "lucide-react";
import { Header } from "@/components/layout/header";
import { useAuth } from "@/hooks/useAuth";
import Inbox from "@/components/messages/Inbox";

export default function VendorMessagesPage() {
  const { user, role, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && (!user || role !== "vendor")) router.push("/auth?type=vendor");
  }, [user, role, loading, router]);

  if (loading || !user) {
    return (
      <>
        <Header />
        <div className="flex min-h-screen items-center justify-center pt-20"><Loader2 className="h-8 w-8 animate-spin text-brand-gold" /></div>
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="min-h-screen bg-surface-secondary pt-20">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-4 flex items-center gap-3">
            <Link href="/dashboard/vendor" aria-label="Back to dashboard" className="press grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-white"><ChevronLeft className="h-5 w-5" /></Link>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-brand-navy sm:text-3xl">Messages</h1>
              <p className="text-sm text-slate-500">Reply to buyer inquiries.</p>
            </div>
          </div>
          <Inbox mode="vendor" />
        </div>
      </main>
    </>
  );
}
