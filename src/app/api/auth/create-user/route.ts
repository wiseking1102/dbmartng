import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordSocialProof } from "@/lib/social-proof";
import { processReferralReward } from "@/lib/referral-rewards";

/**
 * Finishes a brand-new signup. There may be no session yet (email
 * confirmation), so the account is verified against auth.users and only
 * accepted for a few minutes after it was created. Email, role and name come
 * from that record, never from the request body.
 */
const SIGNUP_WINDOW_MS = 10 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const { userId, referralCode } = await request.json();

    if (!userId || typeof userId !== "string") {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data } = await admin.auth.admin.getUserById(userId);
    const user = data?.user;

    if (!user || Date.now() - Date.parse(user.created_at) > SIGNUP_WINDOW_MS) {
      return NextResponse.json({ error: "Signup could not be verified" }, { status: 403 });
    }

    const role = user.user_metadata?.role === "vendor" ? "vendor" : "buyer";
    const fullName: string | null = user.user_metadata?.full_name || null;

    // A database trigger normally creates the profile; this is the fallback.
    const { error } = await admin.from("users").upsert(
      { id: user.id, email: user.email ?? "", role, full_name: fullName } as never,
      { onConflict: "id", ignoreDuplicates: true }
    );

    if (error) {
      console.error("User creation error:", error);
      return NextResponse.json({ error: "Failed to create user profile" }, { status: 500 });
    }

    const displayName = fullName || user.email?.split("@")[0] || "A new user";

    if (typeof referralCode === "string" && referralCode) {
      await processReferralReward({ referralCode, newUserId: user.id, newUserName: displayName });
    }

    await recordSocialProof({
      activity_type: "signup",
      actor_name: displayName,
      actor_role: role,
      metadata: { userId: user.id },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Create user error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
