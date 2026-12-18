import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { EmailOtpType } from "@supabase/supabase-js";

const TYPES: EmailOtpType[] = ["signup", "email", "magiclink", "recovery", "invite", "email_change"];

// Target of the links in Supabase's confirmation / magic-link emails:
//   https://dbmart.ng/api/auth/confirm?token_hash={{ .TokenHash }}&type=email
// Verifies the token, signs the person in, then hands over to /api/auth/callback
// which applies the role / admin-allowlist routing.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  if (!tokenHash || !type || !TYPES.includes(type)) {
    return NextResponse.redirect(`${origin}/auth?error=invalid_link`);
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(list: { name: string; value: string; options: Record<string, unknown> }[]) {
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {}
        },
      },
    }
  );

  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) {
    console.error("Email link verification failed:", error.message);
    return NextResponse.redirect(`${origin}/auth?error=link_expired`);
  }

  const next = searchParams.get("next");
  const role = searchParams.get("role");
  const qs = new URLSearchParams();
  if (type === "recovery") qs.set("next", "/auth/reset");
  else if (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")) qs.set("next", next);
  if (role === "vendor" || role === "buyer") qs.set("type", role);
  return NextResponse.redirect(`${origin}/api/auth/callback?${qs.toString()}`);
}
