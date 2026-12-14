import Link from "next/link";
import Image from "@/components/ui/SafeImage";
import { Search, MapPin, Star } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Category = { id: string; name: string; slug: string; icon: string | null };
type Vendor = {
  id: string;
  slug: string;
  business_name: string;
  cover_image_url: string | null;
  logo_url: string | null;
  is_sponsored: boolean;
  city: string | null;
  state: string | null;
  categories: { name: string } | null;
};

export const revalidate = 300;

const gold =
  "inline-flex h-12 items-center justify-center rounded-xl bg-brand-gold px-6 font-bold text-brand-ink hover:bg-brand-gold-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-gold";

export default async function HomePage() {
  const supabase = await createServerSupabaseClient();

  const [categoryResult, vendorResult] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, slug, icon")
      .eq("is_active", true)
      .order("sort_order")
      .order("name")
      .limit(12),
    supabase
      .from("vendor_profiles")
      .select("id, slug, business_name, cover_image_url, logo_url, is_sponsored, city, state, categories ( name )")
      .neq("subscription_status", "suspended")
      .order("is_sponsored", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const categories = (categoryResult.data ?? []) as unknown as Category[];
  const vendors = (vendorResult.data ?? []) as unknown as Vendor[];

  const { data: reviewData } = vendors.length
    ? await supabase.from("reviews").select("vendor_id, rating").in("vendor_id", vendors.map((v) => v.id))
    : { data: [] };
  const reviews = (reviewData ?? []) as unknown as { vendor_id: string; rating: number }[];

  const ratingFor = (id: string) => {
    const own = reviews.filter((r) => r.vendor_id === id);
    return own.length ? (own.reduce((sum, r) => sum + r.rating, 0) / own.length).toFixed(1) : null;
  };

  return (
    <>
      <Header />
      <main className="bg-surface-secondary">
        <section className="relative overflow-hidden bg-brand-ink text-white">
          {/* The trolley from the logo, drawn large */}
          <svg
            aria-hidden="true"
            viewBox="0 0 640 520"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="pointer-events-none absolute -right-24 bottom-0 w-[34rem] text-brand-gold/25 sm:w-[44rem] lg:right-0"
          >
            <path d="M20 40h80l110 300h300l90-220H130" />
            <path d="M200 175h70c90 0 90 120 0 120h-30z M370 175h90c45 0 45 58 0 60 55 0 55 60 0 60h-55z" />
            <circle cx="250" cy="420" r="38" />
            <circle cx="470" cy="420" r="38" />
          </svg>

          <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-32 sm:px-6 sm:pb-24 sm:pt-40">
            <h1 className="max-w-3xl font-display text-4xl font-extrabold leading-[1.1] sm:text-6xl">
              Find who sells it near you
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-300">
              Search Nigerian shops and service providers, then call or WhatsApp them directly.
            </p>
            <form action="/browse" className="mt-8 flex max-w-xl gap-2 rounded-2xl bg-white p-2">
              <label htmlFor="q" className="sr-only">Search products, services or businesses</label>
              <input
                id="q"
                name="q"
                placeholder="Wig, plumber, jollof rice"
                className="min-w-0 flex-1 rounded-lg px-3 text-brand-ink outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
              />
              <button className={gold}>
                <Search className="h-5 w-5 sm:mr-2" />
                <span className="sr-only sm:not-sr-only">Search</span>
              </button>
            </form>
            <Link href="/auth?type=vendor" className="mt-6 inline-block text-brand-gold underline underline-offset-4">
              Selling something? List your business free
            </Link>
          </div>
        </section>

        {categories.length > 0 && (
          <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <div className="mb-5 flex items-baseline justify-between gap-4">
              <h2 className="font-display text-2xl font-bold text-brand-ink">Categories</h2>
              <Link href="/categories" className="shrink-0 text-sm font-semibold text-brand-navy underline">See all</Link>
            </div>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {categories.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/browse?category=${c.slug}`}
                    className="glass flex h-full items-center gap-3 rounded-xl p-4 font-semibold text-brand-ink hover:!border-brand-gold"
                  >
                    <span aria-hidden="true" className="text-2xl">{c.icon || "🏷️"}</span>
                    <span className="text-sm leading-tight">{c.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <h2 className="mb-5 font-display text-2xl font-bold text-brand-ink">New on DBMartNG</h2>
          {vendors.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-brand-gold bg-white p-8">
              <p className="max-w-md text-lg text-brand-ink">
                The first stores are still being set up. Open yours now and be the first one buyers see.
              </p>
              <Link href="/auth?type=vendor" className={`${gold} mt-5`}>Open your store</Link>
            </div>
          ) : (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {vendors.map((v) => {
                const image = v.cover_image_url || v.logo_url;
                const rating = ratingFor(v.id);
                return (
                  <li key={v.id}>
                    <Link href={`/vendors/${v.slug}`} className="glass block h-full overflow-hidden rounded-2xl hover:!border-brand-gold">
                      {/* Signboard: the business name is the artwork until a photo exists */}
                      <div className="relative flex h-44 items-center justify-center border-b-4 border-brand-gold bg-brand-navy p-4">
                        {image ? (
                          <Image src={image} alt="" fill className="object-cover" sizes="(max-width: 640px) 100vw, 33vw" />
                        ) : (
                          <span className="text-center font-display text-2xl font-bold text-white">{v.business_name}</span>
                        )}
                      </div>
                      <div className="p-4">
                        <h3 className="text-lg font-bold text-brand-ink">{v.business_name}</h3>
                        <p className="text-sm text-slate-600">{v.categories?.name ?? "Business"}</p>
                        <p className="mt-2 flex items-center gap-3 text-sm text-slate-600">
                          <span className="flex items-center gap-1">
                            <MapPin className="h-4 w-4" />
                            {[v.city, v.state].filter(Boolean).join(", ") || "Nigeria"}
                          </span>
                          {rating && (
                            <span className="flex items-center gap-1">
                              <Star className="h-4 w-4 fill-brand-gold text-brand-gold" />
                              {rating}
                            </span>
                          )}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}
