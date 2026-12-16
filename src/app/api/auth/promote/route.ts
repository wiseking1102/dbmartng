import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth/session-user";
import { promoteIfAllowlisted } from "@/lib/auth/allowlist";

// Called after sign-in: makes allowlisted co-founders admins. Identity comes
// from the session; nothing in the body is trusted.
export async function POST(request: Request) {
  const user = await getRequestUser(request);
  if (!user) return NextResponse.json({ admin: false }, { status: 401 });
  return NextResponse.json({ admin: await promoteIfAllowlisted(user) });
}
