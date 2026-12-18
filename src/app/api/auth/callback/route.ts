import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next");
  const next =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/\\")
      ? rawNext
      : null;

  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: Record<string, unknown> }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server Component context
          }
        },
      },
    }
  );

  // Email links verified by /api/auth/confirm arrive with a session and no code.
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : await supabase.auth.getUser().then((r) => ({ error: r.error }));

  if (error) {
    console.error("OAuth callback error:", error);
    return NextResponse.redirect(`${origin}/auth?error=auth_callback_error`);
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    console.error("Get user error:", userError);
    return NextResponse.redirect(`${origin}/auth?error=no_user`);
  }

  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  let userRole = profile?.role;

  // If no profile exists, create one using admin client
  if (!profile) {
    const type = searchParams.get("type") || "buyer";
    const roleToCreate = ["buyer", "vendor"].includes(type) ? type : "buyer";
    
    try {
      const { createAdminClient } = await import("@/lib/supabase/admin");
      const adminClient = createAdminClient();
      
      const { error: insertError } = await adminClient.from("users").insert({
        id: user.id,
        email: user.email || null,
        phone: user.phone || null,
        role: roleToCreate,
        full_name: user.user_metadata?.full_name || null,
      } as never);
      
      if (!insertError) {
        userRole = roleToCreate;
      } else {
        console.error("Failed to create user in callback:", insertError);
      }
    } catch (err) {
      console.error("Admin client error in callback:", err);
    }
  }

  // Allowlisted co-founders/admins become admins on any sign-in method.
  if (userRole !== "admin") {
    const { promoteIfAllowlisted } = await import("@/lib/auth/allowlist");
    if (await promoteIfAllowlisted(user)) userRole = "admin";
  }
  if (userRole === "admin" && (!next || !next.startsWith("/dashboard/admin"))) {
    if (!next || next.startsWith("/dashboard/vendor") || next.startsWith("/onboarding")) {
      return NextResponse.redirect(`${origin}/dashboard/admin`);
    }
  }

  // Password reset and deep links go straight to their destination.
  if (next) {
    return NextResponse.redirect(`${origin}${next}`);
  }

  // The database trigger creates every Google account as a buyer. Honour the
  // "vendor" choice for an account created moments ago.
  const isNewAccount = Date.now() - Date.parse(user.created_at) < 10 * 60 * 1000;

  if (userRole === "buyer" && isNewAccount && searchParams.get("type") === "vendor") {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const { error: upgradeError } = await createAdminClient()
      .from("users")
      .update({ role: "vendor" } as never)
      .eq("id", user.id);
    if (!upgradeError) userRole = "vendor";
  }

  if (userRole === "vendor") {
    const { data: store } = await supabase
      .from("vendor_profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!store) return NextResponse.redirect(`${origin}/onboarding`);
  }

  // Redirect based on role from users table
  if (userRole === "admin" || userRole === "sub_admin") {
    return NextResponse.redirect(`${origin}/dashboard/admin`);
  }

  if (userRole === "vendor") {
    return NextResponse.redirect(`${origin}/dashboard/vendor`);
  }

  if (userRole === "buyer") {
    return NextResponse.redirect(`${origin}/dashboard/buyer`);
  }

  // Fallback: check admin allowlist for legacy admin detection
  if (user.email) {
    try {
      const { data: allowlistEntry } = await supabase
        .from("admin_allowlist")
        .select("claimed")
        .eq("identifier", user.email)
        .maybeSingle();

      if (allowlistEntry?.claimed) {
        await supabase
          .from("users")
          .update({ role: "admin" })
          .eq("id", user.id);

        return NextResponse.redirect(`${origin}/dashboard/admin`);
      }
    } catch (err) {
      console.error("Admin allowlist check error:", err);
    }
  }

  return NextResponse.redirect(`${origin}/dashboard`);
}
