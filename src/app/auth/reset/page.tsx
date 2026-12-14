"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error: updateError } = await createClient().auth.updateUser({ password });
    setSaving(false);
    if (updateError) setError(updateError.message);
    else router.replace("/auth");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-secondary p-4">
      <form onSubmit={save} className="glass w-full max-w-sm space-y-4 rounded-2xl p-6">
        <h1 className="font-display text-xl font-bold text-brand-ink">Choose a new password</h1>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <label className="block text-sm font-semibold text-brand-ink">
          New password
          <input type="password" minLength={8} required autoComplete="new-password" value={password}
            onChange={(e) => setPassword(e.target.value)} className="field mt-1" />
        </label>
        <Button type="submit" loading={saving} className="w-full">Save password</Button>
      </form>
    </main>
  );
}
