import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRequestUser } from "@/lib/auth/session-user";

/** Update the signed-in user's own name. Role and email are never editable here. */
export async function PATCH(request: Request) {
  const user = await getRequestUser(request);
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const fullName = typeof body?.fullName === "string" ? body.fullName.trim().slice(0, 120) : "";
  if (!fullName) return NextResponse.json({ error: "Enter your name." }, { status: 400 });

  const { error } = await createAdminClient()
    .from("users")
    .update({ full_name: fullName } as never)
    .eq("id", user.id);

  if (error) {
    console.error("Account update error:", error);
    return NextResponse.json({ error: "Could not save your name." }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}
