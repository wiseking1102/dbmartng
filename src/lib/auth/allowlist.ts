import { createAdminClient } from "@/lib/supabase/admin";
import { normalizePhone } from "@/lib/auth/phone";

interface AuthUserLike {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
  phone?: string | null;
  user_metadata?: { full_name?: string } | null;
}

/**
 * If the signed-in user's VERIFIED email or phone is on the admin allowlist,
 * make them an admin (and claim the entry). Safe to call on every sign-in.
 * Returns true when the user is an admin after the call.
 */
export async function promoteIfAllowlisted(user: AuthUserLike): Promise<boolean> {
  const ids: string[] = [];
  if (user.email && user.email_confirmed_at) ids.push(user.email.toLowerCase().trim());
  if (user.phone) ids.push(normalizePhone(user.phone));
  if (!ids.length) return false;

  const admin = createAdminClient() as any;
  const { data: entry } = await admin
    .from("admin_allowlist")
    .select("identifier, claimed, linked_user_id")
    .in("identifier", ids)
    .limit(1)
    .maybeSingle();
  if (!entry) return false;
  if (entry.claimed && entry.linked_user_id && entry.linked_user_id !== user.id) return false;

  const { error } = await admin.from("users").upsert(
    {
      id: user.id,
      email: user.email ?? null,
      role: "admin",
      full_name: user.user_metadata?.full_name ?? null,
    },
    { onConflict: "id", ignoreDuplicates: false }
  );
  if (error) {
    console.error("promoteIfAllowlisted upsert failed:", error);
    return false;
  }
  await admin
    .from("admin_allowlist")
    .update({ claimed: true, linked_user_id: user.id })
    .eq("identifier", entry.identifier);
  await admin.from("admin_audit_log").insert({
    admin_user_id: user.id,
    action: "admin_account_created",
    new_value: { identifier: entry.identifier, via: "sign_in" },
  });
  return true;
}
