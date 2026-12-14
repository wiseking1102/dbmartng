import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getBearerUser } from "@/lib/auth/server-auth";

export async function POST(request: Request) {
  try {
    const user = await getBearerUser(request);
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const userId = user.id;
    const { decision } = await request.json();

    if (!decision || !["pro", "free"].includes(decision)) {
      return NextResponse.json(
        { error: "decision (pro|free) is required" },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();

    const updateData: Record<string, any> = {
      trial_decision_made: true,
      trial_decision: decision,
    };

    if (decision === "free") {
      updateData.subscription_status = "free";
    }
    // If "pro", subscription_status stays "trial" until Paystack payment completes

    const { error } = await adminClient
      .from("vendor_profiles")
      .update(updateData as never)
      .eq("user_id", userId);

    if (error) {
      console.error("Trial decision error:", error);
      return NextResponse.json(
        { error: "Failed to save decision" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      decision,
      subscription_status: decision === "free" ? "free" : "trial",
    });
  } catch (err) {
    console.error("Trial decision error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
