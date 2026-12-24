import { NextResponse } from "next/server";
import { getBearerUser } from "@/lib/auth/server-auth";
import { createAdminClient } from "@/lib/supabase/admin";

type Sub = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };

export async function POST(request: Request) {
  const user = await getBearerUser(request);
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const sub = (await request.json().catch(() => null)) as Sub | null;
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth || !sub.endpoint.startsWith("https://")) {
    return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
  }
  const db = createAdminClient() as any;
  const { error } = await db.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      user_agent: (request.headers.get("user-agent") || "").slice(0, 200),
    },
    { onConflict: "endpoint" }
  );
  if (error) return NextResponse.json({ error: "Could not save" }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = await getBearerUser(request);
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const { endpoint } = (await request.json().catch(() => ({}))) as { endpoint?: string };
  if (!endpoint) return NextResponse.json({ error: "Missing endpoint" }, { status: 400 });
  const db = createAdminClient() as any;
  await db.from("push_subscriptions").delete().eq("user_id", user.id).eq("endpoint", endpoint);
  return NextResponse.json({ ok: true });
}
