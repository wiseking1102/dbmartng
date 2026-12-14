import { createAdminClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * The authenticated user for an API request: a bearer token if one is sent,
 * otherwise the Supabase session cookie (SameSite=Lax, so not sent on
 * cross-site POSTs).
 */
export async function getRequestUser(request: Request) {
  const header = request.headers.get("authorization");

  if (header?.startsWith("Bearer ")) {
    const { data } = await createAdminClient().auth.getUser(header.slice(7).trim());
    return data.user ?? null;
  }

  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}
