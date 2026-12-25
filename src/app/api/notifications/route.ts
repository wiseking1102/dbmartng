import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { consumeRateLimit } from "@/lib/rate-limit";

// GET /api/notifications?userId=xxx&limit=50 — Fetch user notifications
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const rawLimit = searchParams.get("limit");
    const parsedLimit = rawLimit === null ? 50 : Number(rawLimit);
    const unreadOnly = searchParams.get("unreadOnly") === "true";

    if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
      return NextResponse.json({ error: "limit must be a positive whole number" }, { status: 400 });
    }
    const limit = Math.min(parsedLimit, 100);

    if (!userId) {
      return NextResponse.json(
        { error: "userId is required" },
        { status: 400 }
      );
    }

    // Verify the requesting user is the same as the requested user
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || user.id !== userId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!(await consumeRateLimit(user.id, "notifications_read", 120, 60))) {
      return NextResponse.json({ error: "Too many notification requests. Try again shortly." }, { status: 429 });
    }

    const adminClient = createAdminClient();

    let query = adminClient
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (unreadOnly) {
      query = query.is("read_at", null);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Notifications fetch error:", error);
      return NextResponse.json(
        { error: "Failed to fetch notifications" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, data });
  } catch (err) {
    console.error("Notifications fetch error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// PUT /api/notifications — Mark the authenticated user's notifications as read.
export async function PUT(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "A valid JSON request body is required" }, { status: 400 });
    }
    const { userId, notificationId, markAll } = body as {
      userId?: unknown;
      notificationId?: unknown;
      markAll?: unknown;
    };

    if (!userId) {
      return NextResponse.json(
        { error: "userId is required" },
        { status: 400 }
      );
    }

    // Verify authorization
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || user.id !== userId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!(await consumeRateLimit(user.id, "notifications_update", 60, 60))) {
      return NextResponse.json({ error: "Too many notification updates. Try again shortly." }, { status: 429 });
    }

    const adminClient = createAdminClient();

    const updateData = {
      read_at: new Date().toISOString(),
    };

    let query = adminClient
      .from("notifications")
      .update(updateData as never);

    if (markAll === true) {
      query = query.eq("user_id", userId).is("read_at", null);
    } else if (typeof notificationId === "string" && notificationId.trim()) {
      query = query.eq("id", notificationId.trim()).eq("user_id", userId);
    } else {
      return NextResponse.json(
        { error: "notificationId or markAll is required" },
        { status: 400 }
      );
    }

    const { error: updateError } = await query;

    if (updateError) {
      console.error("Notification update error:", updateError);
      return NextResponse.json(
        { error: "Failed to update notifications" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Notification update error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
