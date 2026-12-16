import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizePhone } from "@/lib/auth/phone";
import { getRequestUser } from "@/lib/auth/session-user";

export async function POST(request: Request) {
  try {
    const { fullName } = await request.json();

    // The caller must be signed in (they verified an emailed code). Identity
    // comes from that session, never from the request body.
    const sessionUser = await getRequestUser(request);

    const verifiedEmail =
      sessionUser?.email && sessionUser.email_confirmed_at
        ? sessionUser.email.toLowerCase().trim()
        : null;
    const verifiedPhone = sessionUser?.phone ? normalizePhone(sessionUser.phone) : null;
    if (!sessionUser || (!verifiedEmail && !verifiedPhone)) {
      return NextResponse.json({ error: "Verify your email or phone first" }, { status: 401 });
    }

    const userId = sessionUser.id;
    const adminClient = createAdminClient();
    // Match whichever verified identifier is on the allowlist
    const candidates = [verifiedEmail, verifiedPhone].filter(Boolean) as string[];
    const { data: matches } = await adminClient
      .from("admin_allowlist")
      .select("identifier")
      .in("identifier", candidates);
    const normalizedEmail = ((matches as { identifier: string }[] | null)?.[0]?.identifier ??
      candidates[0]) as string;
    const accountEmail = verifiedEmail ?? sessionUser.email ?? null;

    // Verify the identifier is in the allowlist and not yet claimed
    const { data: allowlistEntry, error: lookupError } = await (adminClient
      .from("admin_allowlist")
      .select("*")
      .eq("identifier", normalizedEmail)
      .maybeSingle() as never) as unknown as { data: { claimed: boolean } | null; error: any };

    if (lookupError) {
      console.error("Allowlist lookup error:", lookupError);
      return NextResponse.json(
        { error: "Failed to verify admin identifier" },
        { status: 500 }
      );
    }

    if (!allowlistEntry) {
      return NextResponse.json(
        { error: "Identifier not found in admin allowlist" },
        { status: 403 }
      );
    }

    if (allowlistEntry.claimed && (allowlistEntry as any).linked_user_id === userId) {
      return NextResponse.json({ success: true, message: "Already an admin" });
    }
    if (allowlistEntry.claimed) {
      return NextResponse.json(
        { error: "Admin identifier already claimed" },
        { status: 409 }
      );
    }

    // Create user profile with admin role (using service role bypasses RLS)
    const { error: insertError } = await adminClient.from("users").upsert({
      id: userId,
      email: accountEmail,
      role: "admin",
      full_name: fullName || null,
    } as never);

    if (insertError) {
      console.error("User creation error:", insertError);
      return NextResponse.json(
        { error: "Failed to create admin user" },
        { status: 500 }
      );
    }

    // Mark allowlist as claimed
    const { error: claimError } = await adminClient
      .from("admin_allowlist")
      .update({
        claimed: true,
        linked_user_id: userId,
      } as never)
      .eq("identifier", normalizedEmail);

    if (claimError) {
      console.error("Claim error:", claimError);
      return NextResponse.json(
        { error: "Failed to claim admin identifier" },
        { status: 500 }
      );
    }

    // Log to audit trail
    const { error: auditError } = await adminClient
      .from("admin_audit_log")
      .insert({
        admin_user_id: userId,
        action: "admin_account_created",
        new_value: { email: normalizedEmail, is_first_setup: true },
      } as never);

    if (auditError) {
      console.error("Audit log error:", auditError);
      // Non-fatal - don't block setup for audit failure
    }

    return NextResponse.json({
      success: true,
      message: "Admin account created successfully",
    });
  } catch (err) {
    console.error("Admin setup error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
