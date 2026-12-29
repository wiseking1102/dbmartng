import type { MetadataRoute } from "next";

const BASE_URL = "https://dbmart.ng";

// Re-generate the sitemap periodically rather than on every request.
// This keeps the sitemap fresh while avoiding unnecessary database queries.
// Rebuild at least every five minutes; publish handlers also invalidate this route immediately.
export const revalidate = 300;

type QueryResult<T> = { data: T[] | null; error: unknown };
type RangeQuery<T> = { range(from: number, to: number): PromiseLike<QueryResult<T>> };

// Supabase returns at most 1,000 rows by default. Page through every public record
// so large catalogues never silently disappear from the sitemap.
async function fetchAllRows<T>(createQuery: () => RangeQuery<T>): Promise<QueryResult<T>> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await createQuery().range(from, from + 999);
    if (error) return { data: rows, error };
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < 1000) break;
  }
  return { data: rows, error: null };
}

type SitemapEntry = MetadataRoute.Sitemap[number];

const staticRoutes: SitemapEntry[] = [
  {
    url: BASE_URL,
    changeFrequency: "weekly",
    priority: 1.0,
  },
  {
    url: `${BASE_URL}/browse`,
    changeFrequency: "daily",
    priority: 0.9,
  },
  {
    url: `${BASE_URL}/listings`,
    changeFrequency: "daily",
    priority: 0.9,
  },
  {
    url: `${BASE_URL}/founders/gold-dylan`,
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    url: `${BASE_URL}/categories`,
    changeFrequency: "weekly",
    priority: 0.9,
  },
  {
    url: `${BASE_URL}/pricing`,
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    url: `${BASE_URL}/about`,
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    url: `${BASE_URL}/careers`,
    changeFrequency: "weekly",
    priority: 0.7,
  },
  {
    url: `${BASE_URL}/contact`,
    changeFrequency: "monthly",
    priority: 0.6,
  },
  {
    url: `${BASE_URL}/faq`,
    changeFrequency: "monthly",
    priority: 0.6,
  },

  // Public legal/documentation pages
  {
    url: `${BASE_URL}/legal/terms`,
    changeFrequency: "yearly",
    priority: 0.4,
  },
  {
    url: `${BASE_URL}/legal/privacy`,
    changeFrequency: "yearly",
    priority: 0.4,
  },
  {
    url: `${BASE_URL}/legal/ndpr`,
    changeFrequency: "yearly",
    priority: 0.4,
  },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sitemapEntries: MetadataRoute.Sitemap = [...staticRoutes];

  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");

    const supabase = createAdminClient();

    /*
     * Fetch all public categories.
     *
     * Category detail pages use:
     * /categories/[slug]
     *
     * Only records that actually exist in the categories table
     * are added, so the sitemap stays synchronized with the database.
     */
    const categoriesPromise = fetchAllRows<{ id: string; slug: string | null; created_at: string | null }>(() =>
      supabase
        .from("categories")
        .select("id, slug, created_at")
        .not("slug", "is", null)
    );

    /*
     * Fetch verified vendor profiles.
     *
     * Vendor detail pages use:
     * /vendors/[slug]
     */
    const vendorsPromise = fetchAllRows<{ slug: string | null; updated_at: string | null; description: string | null }>(() =>
      supabase
        .from("vendor_profiles")
        .select("slug, updated_at, description")
        .eq("is_verified", true)
        .not("slug", "is", null)
    );

    /*
     * Fetch approved listings.
     *
     * Listing detail pages use:
     * /listings/[slug]
     */
    const listingsPromise = fetchAllRows<{ slug: string | null; updated_at: string | null; category_id: string | null; image_urls: string[] | null; description: string | null }>(() =>
      supabase
        .from("listings")
        .select("slug, updated_at, category_id, image_urls, description")
        .eq("status", "approved")
        .not("slug", "is", null)
    );

    const [
      { data: categories, error: categoriesError },
      { data: vendors, error: vendorsError },
      { data: listings, error: listingsError },
    ] = await Promise.all([
      categoriesPromise,
      vendorsPromise,
      listingsPromise,
    ]);

    /*
     * Categories
     */
    if (!categoriesError && categories) {
      // Empty categories are thin pages (noindex), so they stay out of the sitemap.
      const usedCategoryIds = new Set(
        (listings ?? []).map((l: { category_id?: string | null }) => l.category_id).filter(Boolean)
      );
      const categoryRoutes: SitemapEntry[] = categories
        .filter((category) => category.slug && usedCategoryIds.has(category.id))
        .map((category) => ({
          url: `${BASE_URL}/categories/${encodeURIComponent(
            String(category.slug)
          )}`,
          ...(category.created_at
            ? { lastModified: new Date(category.created_at) }
            : {}),
          changeFrequency: "weekly" as const,
          priority: 0.8,
        }));

      sitemapEntries.push(...categoryRoutes);
    } else if (categoriesError) {
      console.error("Sitemap categories query error:", categoriesError);
    }

    /*
     * Verified vendors
     */
    if (!vendorsError && vendors) {
      const vendorRoutes: SitemapEntry[] = vendors
        .filter((vendor) => vendor.slug && (vendor.description?.trim().length ?? 0) >= 80)
        .map((vendor) => ({
          url: `${BASE_URL}/vendors/${encodeURIComponent(
            String(vendor.slug)
          )}`,
          ...(vendor.updated_at
            ? { lastModified: new Date(vendor.updated_at) }
            : {}),
          changeFrequency: "weekly" as const,
          priority: 0.8,
        }));

      sitemapEntries.push(...vendorRoutes);
    } else if (vendorsError) {
      console.error("Sitemap vendors query error:", vendorsError);
    }

    /*
     * Approved listings
     */
    if (!listingsError && listings) {
      const listingRoutes: SitemapEntry[] = listings
        .filter((listing) => listing.slug && (listing.description?.trim().length ?? 0) >= 80 && Array.isArray(listing.image_urls) && listing.image_urls.some((u) => u.startsWith("https://")))
        .map((listing) => ({
          url: `${BASE_URL}/listings/${encodeURIComponent(
            String(listing.slug)
          )}`,
          ...(listing.updated_at
            ? { lastModified: new Date(listing.updated_at) }
            : {}),
          changeFrequency: "weekly" as const,
          priority: 0.8,
          // Image entries help the photos appear in Google Images.
          ...(Array.isArray((listing as { image_urls?: string[] }).image_urls) &&
          ((listing as { image_urls?: string[] }).image_urls ?? []).some((u) => u.startsWith("https://"))
            ? {
                images: ((listing as { image_urls?: string[] }).image_urls ?? [])
                  .filter((u) => u.startsWith("https://"))
                  .slice(0, 5),
              }
            : {}),
        }));

      sitemapEntries.push(...listingRoutes);
    } else if (listingsError) {
      console.error("Sitemap listings query error:", listingsError);
    }
  } catch (error) {
    /*
     * If Supabase temporarily fails, return the static public
     * sitemap instead of causing /sitemap.xml to fail completely.
     */
    console.error("Sitemap generation error:", error);
  }

  /*
   * Remove accidental duplicate URLs before returning the sitemap.
   */
  const uniqueEntries = Array.from(
    new Map(
      sitemapEntries.map((entry) => [entry.url, entry])
    ).values()
  );

  return uniqueEntries;
}