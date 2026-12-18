import { getProPrice } from "@/lib/platform-settings";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAdmin } from "@/lib/auth/admin-auth";

/**
 * GET /api/admin/analytics
 *
 * Platform-wide admin metrics, all aggregated server-side with
 * a single service-role client. No client-side aggregation.
 *
 * Response shape (matches the admin analytics page):
 * {
 *   overview: {
 *     totalVendors, activeListings, proSubscriptions, pendingReviews,
 *     totalReviews, totalMessages, openComplaints, averageRating
 *   },
 *   trends: {
 *     newVendorsThisWeek, newListingsThisWeek
 *   },
 *   revenue: {
 *     monthlyEstimateNaira, proVendorCount
 *   },
 *   categories: [{ name, count }]
 * }
 */
export async function GET(request: Request) {
  try {
    const admin = await authenticateAdmin(request, "analytics.view");

    if (!admin) {
      return NextResponse.json(
        { error: "Admin authentication required" },
        { status: 401 }
      );
    }

    const supabase = createAdminClient();

    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const [
      vendorRows,
      listingRows,
      subscriptionRows,
      reviewRows,
      messageRows,
      complaintRows,
      newVendorRows,
      newListingRows,
      pendingRows,
    ] = await Promise.all([
      supabase.from("vendor_profiles").select("id", { count: "exact", head: true }),
      supabase.from("listings").select("id", { count: "exact", head: true }).eq("status", "approved"),
      supabase.from("subscriptions").select("id", { count: "exact", head: true }).eq("status", "active"),
      supabase.from("reviews").select("id", { count: "exact", head: true }),
      supabase.from("contact_messages").select("id", { count: "exact", head: true }),
      supabase.from("vendor_complaints").select("id", { count: "exact", head: true }).eq("status", "open"),
      supabase.from("vendor_profiles").select("id", { count: "exact", head: true }).gte("created_at", weekAgo),
      supabase.from("listings").select("id", { count: "exact", head: true }).gte("created_at", weekAgo),
      supabase.from("listings").select("id", { count: "exact", head: true }).eq("status", "pending_review"),
    ]);

    const totalVendors = vendorRows.count ?? 0;
    const activeListings = listingRows.count ?? 0;
    const proSubscriptions = subscriptionRows.count ?? 0;
    const pendingReviews = pendingRows.count ?? 0;
    const totalReviews = reviewRows.count ?? 0;
    const totalMessages = messageRows.count ?? 0;
    const openComplaints = complaintRows.count ?? 0;

    const { data: ratingData } = await supabase
      .from("reviews")
      .select("rating")
      .limit(1000);

    const ratings = (ratingData as unknown as { rating: number }[] | null) || [];

    const averageRating =
      ratings.length > 0
        ? Math.round(
            (ratings.reduce((sum, r) => sum + (r.rating || 0), 0) /
              ratings.length) *
              10
          ) / 10
        : 0;

    const newVendorsThisWeek = newVendorRows.count ?? 0;
    const newListingsThisWeek = newListingRows.count ?? 0;

    // Estimate only: active subscriptions at the current monthly Pro price.
    const proVendorCount = proSubscriptions;
    const monthlyEstimateNaira = proVendorCount * (await getProPrice());

    const { data: categoryData } = await supabase
      .from("vendor_profiles")
      .select("category_id")
      .neq("subscription_status", "suspended")
      .limit(10000);

    const categoryIds =
      (categoryData as unknown as { category_id: string | null }[] | null) || [];

    const categoryCounts = new Map<string, number>();

    for (const row of categoryIds) {
      if (row.category_id) {
        categoryCounts.set(
          row.category_id,
          (categoryCounts.get(row.category_id) || 0) + 1
        );
      }
    }

    const { data: categoryNames } = await supabase
      .from("categories")
      .select("id, name")
      .in(
        "id",
        Array.from(categoryCounts.keys()).filter(Boolean)
      );

    const nameById = new Map<string, string>();
    (categoryNames as unknown as { id: string; name: string }[] | null)
      ?.forEach((category) => {
        if (category && category.id) {
          nameById.set(category.id, category.name);
        }
      });

    const categories = Array.from(categoryCounts.entries())
      .map(([categoryId, count]) => ({
        name: nameById.get(categoryId) || "Uncategorised",
        count,
      }))
      .sort((a, b) => b.count - a.count);

    return NextResponse.json({
      success: true,
      data: {
        overview: {
          totalVendors,
          activeListings,
          proSubscriptions,
          pendingReviews,
          totalReviews,
          totalMessages,
          openComplaints,
          averageRating,
        },
        trends: {
          newVendorsThisWeek,
          newListingsThisWeek,
        },
        // Money figures are for full admins only; sub-admins get a hidden marker.
        revenue:
          admin.role === "admin"
            ? { monthlyEstimateNaira, proVendorCount }
            : { monthlyEstimateNaira: 0, proVendorCount: 0, hidden: true },
        categories,
      },
    });
  } catch (error) {
    console.error("Admin analytics error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Failed to load analytics",
      },
      { status: 500 }
    );
  }
}
