import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRequestUser } from "@/lib/auth/session-user";
import { consumeRateLimit } from "@/lib/rate-limit";

// POST: a buyer rates a vendor (one review each; posting again edits it).
export async function POST(request: Request) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: "Sign in to leave a review" }, { status: 401 });
    if (!(await consumeRateLimit(user.id, "reviews", 10, 60))) {
      return NextResponse.json({ error: "Too many reviews. Try again later." }, { status: 429 });
    }

    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const vendorId = typeof b.vendorId === "string" ? b.vendorId : "";
    const rating = Number(b.rating);
    const body = typeof b.body === "string" ? b.body.trim().slice(0, 1500) : "";
    if (!vendorId || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ error: "Choose a rating from 1 to 5" }, { status: 400 });
    }

    const admin = createAdminClient() as any;
    const { data: me } = await admin.from("users").select("role, full_name").eq("id", user.id).maybeSingle();
    if (me?.role !== "buyer") {
      return NextResponse.json({ error: "Only buyer accounts can leave reviews" }, { status: 403 });
    }
    const { data: vendor } = await admin.from("vendor_profiles").select("id, user_id, business_name, slug").eq("id", vendorId).maybeSingle();
    if (!vendor) return NextResponse.json({ error: "Vendor not found" }, { status: 404 });

    const { data: existing } = await admin.from("reviews").select("id").eq("buyer_id", user.id).eq("vendor_id", vendorId).maybeSingle();
    const { error } = existing
      ? await admin.from("reviews").update({ rating, body: body || null }).eq("id", existing.id)
      : await admin.from("reviews").insert({ buyer_id: user.id, vendor_id: vendorId, rating, body: body || null });
    if (error) return NextResponse.json({ error: "Could not save your review" }, { status: 500 });

    if (!existing) {
      await admin.from("notifications").insert({
        user_id: vendor.user_id,
        type: "new_review",
        title: `New ${rating}-star review`,
        body: body ? body.slice(0, 120) : `${me?.full_name || "A buyer"} rated ${vendor.business_name}.`,
        payload: { url: "/dashboard/vendor/reviews" },
      });
    }
    return NextResponse.json({ success: true, updated: !!existing });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// GET: reviews of the signed-in vendor's store, for the reply screen.
export async function GET(request: Request) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    const admin = createAdminClient() as any;
    const { data: vendor } = await admin.from("vendor_profiles").select("id").eq("user_id", user.id).maybeSingle();
    if (!vendor) return NextResponse.json({ data: [] });
    const { data, error } = await admin.from("reviews").select("id, rating, body, vendor_reply, created_at").eq("vendor_id", vendor.id).order("created_at", { ascending: false }).limit(100);
    if (error) return NextResponse.json({ error: "Could not load reviews" }, { status: 500 });
    return NextResponse.json({ data });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// PATCH: the vendor replies to a review of their store.
export async function PATCH(request: Request) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    if (!(await consumeRateLimit(user.id, "review_replies", 10, 60))) {
      return NextResponse.json({ error: "Too many replies. Try again later." }, { status: 429 });
    }
    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const reviewId = typeof b.reviewId === "string" ? b.reviewId : "";
    const reply = typeof b.reply === "string" ? b.reply.trim().slice(0, 1000) : "";
    if (!reviewId) return NextResponse.json({ error: "reviewId is required" }, { status: 400 });

    const admin = createAdminClient() as any;
    const { data: review } = await admin.from("reviews").select("id, buyer_id, vendor_profiles!inner(user_id, business_name, slug)").eq("id", reviewId).maybeSingle();
    if (!review || review.vendor_profiles.user_id !== user.id) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }
    const { error } = await admin.from("reviews").update({ vendor_reply: reply || null }).eq("id", reviewId);
    if (error) return NextResponse.json({ error: "Could not save your reply" }, { status: 500 });
    if (reply) {
      await admin.from("notifications").insert({
        user_id: review.buyer_id,
        type: "review_reply",
        title: `${review.vendor_profiles.business_name} replied to your review`,
        body: reply.slice(0, 120),
        payload: { url: `/vendors/${review.vendor_profiles.slug}` },
      });
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
