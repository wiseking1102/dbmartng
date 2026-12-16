import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getBearerUser } from "@/lib/auth/server-auth";

/**
 * GET /api/vendor/messages
 *
 * Vendor-side inbox: buyers who have messaged this vendor.
 * Shape matches the vendor messages page:
 * { id (buyer user id), buyer_id, buyer_name, buyer_email,
 *   last_message, last_message_at, unread_count, total_messages }
 */
export async function GET(request: Request) {
  try {
    const user = await getBearerUser(request);

    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const adminClient = createAdminClient() as any;

    // Every message this vendor sent or received, newest first
    const { data, error } = await adminClient
      .from("messages")
      .select("id, sender_id, receiver_id, body, is_read, created_at")
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(1000);

    if (error) {
      console.error("[vendor-messages] fetch error:", error);
      return NextResponse.json({ error: "Failed to load messages" }, { status: 500 });
    }

    const rows = (data as unknown as Record<string, unknown>[] | null) || [];
    const byBuyer = new Map<string, { last: Record<string, unknown>; unread: number; total: number }>();
    for (const r of rows) {
      const other = (r.sender_id === user.id ? r.receiver_id : r.sender_id) as string;
      const t = byBuyer.get(other) ?? { last: r, unread: 0, total: 0 };
      t.total += 1;
      if (r.receiver_id === user.id && r.is_read === false) t.unread += 1;
      byBuyer.set(other, t);
    }
    const buyerIds = [...byBuyer.keys()];
    if (buyerIds.length === 0) {
      return NextResponse.json({ success: true, data: [] });
    }

    const { data: buyersData } = await adminClient
      .from("users")
      .select("id, full_name, email")
      .in("id", buyerIds);
    const buyerMap = new Map(
      ((buyersData as { id: string; full_name: string | null; email: string | null }[] | null) || []).map((b) => [b.id, b])
    );

    const threads = buyerIds.map((buyerId) => {
      const t = byBuyer.get(buyerId)!;
      const buyer = buyerMap.get(buyerId);
      return {
        id: buyerId,
        buyer_id: buyerId,
        buyer_name: buyer?.full_name || "Buyer",
        buyer_email: buyer?.email || "",
        last_message: String(t.last.body || "").slice(0, 120),
        last_message_at: String(t.last.created_at || ""),
        unread_count: t.unread,
        total_messages: t.total,
      };
    });

    return NextResponse.json({ success: true, data: threads });
  } catch (err) {
    console.error("[vendor-messages] error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
