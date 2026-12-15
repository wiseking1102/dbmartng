"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { createClient } from "@/lib/supabase/client";

type Cat = { id: string; name: string; icon: string | null; type: string; parent_id: string | null; is_active: boolean; vendor_count: number };

export default function AdminCategoriesPage() {
  const [cats, setCats] = useState<Cat[]>([]);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ name: "", icon: "", parentId: "", type: "goods" });

  const call = useCallback(async (method: string, body?: unknown) => {
    const { data } = await createClient().auth.getSession();
    const res = await fetch("/api/admin/categories", {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { ok: res.ok, json: await res.json().catch(() => ({})) };
  }, []);

  const load = useCallback(async () => {
    const { ok, json } = await call("GET");
    if (ok) setCats(json.data);
    else setMsg(json.error || "Could not load categories");
  }, [call]);

  useEffect(() => { load(); }, [load]);

  const act = async (method: string, body: unknown, done: string) => {
    const { ok, json } = await call(method, body);
    setMsg(ok ? done : json.error || "Something went wrong");
    if (ok) load();
    return ok;
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await act("POST", form, "Category added")) setForm({ name: "", icon: "", parentId: "", type: form.type });
  };

  const parents = cats.filter((c) => !c.parent_id);
  const row = (c: Cat, sub = false) => (
    <li key={c.id} className={`flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 ${sub ? "ml-8" : ""}`}>
      <span aria-hidden="true" className="text-xl">{c.icon || "🏷️"}</span>
      <span className={`font-semibold ${c.is_active ? "" : "text-slate-400 line-through"}`}>{c.name}</span>
      <span className="text-sm text-slate-500">{c.vendor_count} vendors</span>
      <span className="ml-auto flex gap-2">
        <button className="press h-9 rounded-full border px-4 text-sm" onClick={() => act("PATCH", { id: c.id, is_active: !c.is_active }, c.is_active ? "Hidden from buyers" : "Visible to buyers")}>
          {c.is_active ? "Hide" : "Show"}
        </button>
        <button className="press h-9 rounded-full border border-red-300 px-4 text-sm text-red-700" onClick={() => confirm(`Delete ${c.name}?`) && act("DELETE", { id: c.id }, "Category deleted")}>Delete</button>
      </span>
    </li>
  );

  return (
    <>
      <Header />
      <main className="min-h-screen bg-surface-secondary px-4 pb-16 pt-24">
        <div className="mx-auto max-w-3xl">
          <Link href="/dashboard/admin" className="text-sm font-semibold underline">Admin</Link>
          <h1 className="section-title mt-2 mb-6">Categories</h1>
          <form onSubmit={add} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_5rem_1fr_auto]">
            <input required minLength={2} placeholder="Category name" aria-label="Category name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="field" />
            <input placeholder="🏷️" aria-label="Emoji icon" maxLength={4} value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} className="field" />
            <select aria-label="Parent category" value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })} className="field">
              <option value="">Top-level category</option>
              {parents.map((p) => <option key={p.id} value={p.id}>Under {p.name}</option>)}
            </select>
            <button className="btn-gold h-12 px-6">Add</button>
          </form>
          {msg && <p role="status" className="mb-4 text-sm font-semibold">{msg}</p>}
          <ul className="space-y-2">
            {parents.map((p) => (
              <li key={p.id} className="space-y-2">
                <ul>{row(p)}</ul>
                <ul className="space-y-2">{cats.filter((c) => c.parent_id === p.id).map((c) => row(c, true))}</ul>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </>
  );
}
