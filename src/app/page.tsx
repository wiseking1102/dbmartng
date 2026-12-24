import Link from "next/link";
import Image from "@/components/ui/SafeImage";
import { MapPin, Star, ArrowUpRight, BadgeCheck, MessageCircle, Store } from "lucide-react";
import AdSlot from "@/components/ads/AdSlot";
import HeroSection from "@/components/home/HeroSection";
import { Header } from "@/components/layout/header";
import { FollowSection } from "@/components/social/FollowSection";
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

export default async function HomePage() {
  const supabase = await createServerSupabaseClient();

  const [categoryResult, vendorResult] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, slug, icon")
      .eq("is_active", true)
      .order("sort_order")
      .order("name"),
    supabase
      .from("vendor_profiles")
      .select("id, slug, business_name, cover_image_url, logo_url, is_sponsored, city, state, categories ( name )")
      .neq("subscription_status", "suspended")
      .order("is_sponsored", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  // Latest approved listings: crawlable links straight from the homepage to every new product.
  const { data: freshData } = await supabase
    .from("listings")
    .select("id, slug, title, price, image_urls, is_service, vendor_profiles ( business_name, city )")
    .eq("status", "approved")
    .not("slug", "is", null)
    .order("created_at", { ascending: false })
    .limit(8);
  const fresh = (freshData ?? []) as unknown as {
    id: string; slug: string; title: string; price: number | null; image_urls: string[] | null; is_service: boolean;
    vendor_profiles: { business_name: string; city: string | null } | null;
  }[];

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
        <HeroSection categories={categories.map(({ name, slug }) => ({ name, slug }))} />

        {categories.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <div className="mb-8 flex items-end justify-between gap-4">
              <h2 className="section-title">Shop by category</h2>
              <Link href="/categories" className="shrink-0 font-semibold text-brand-navy underline underline-offset-4">All {categories.length}</Link>
            </div>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {categories.slice(0, 12).map((c) => (
                <li key={c.id}>
                  <Link href={`/browse?category=${c.slug}`} className="tile group flex h-36 flex-col justify-between p-4 sm:h-40 sm:p-5">
                    <span className="flex items-start justify-between">
                      <span aria-hidden="true" className="text-3xl">{c.icon || "🏷️"}</span>
                      <ArrowUpRight className="h-5 w-5 text-slate-400 transition group-hover:text-brand-ink" />
                    </span>
                    <span className="font-display text-base font-bold leading-tight text-brand-ink sm:text-lg">{c.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8 empty:hidden">
          <AdSlot placement="home" />
        </div>

        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-24 lg:px-8">
          <h2 className="section-title mb-8">New on DBMartNG</h2>
          {vendors.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 sm:p-12">
              <p className="max-w-lg font-display text-2xl font-bold text-brand-ink">
                The first stores are being verified. Open yours and be the first one buyers see.
              </p>
              <Link href="/auth?type=vendor" className="btn-gold mt-6 h-12 px-7">Open your store</Link>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {vendors.map((v) => {
                const image = v.cover_image_url || v.logo_url;
                const rating = ratingFor(v.id);
                return (
                  <li key={v.id}>
                    <Link href={`/vendors/${v.slug}`} className="tile group block h-full overflow-hidden">
                      {/* Signboard: the business name is the artwork until a photo exists */}
                      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-brand-navy p-6">
                        {image ? (
                          <Image src={image} alt="" fill className="object-cover transition duration-500 group-hover:scale-105" sizes="(max-width: 640px) 100vw, 33vw" />
                        ) : (
                          <span className="text-center font-display text-3xl font-extrabold text-white">{v.business_name}</span>
                        )}
                      </div>
                      <div className="p-5">
                        <h3 className="font-display text-xl font-bold text-brand-ink">{v.business_name}</h3>
                        <p className="text-slate-600">{v.categories?.name ?? "Business"}</p>
                        <p className="mt-3 flex items-center gap-4 text-sm text-slate-600">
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

        {fresh.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-24 lg:px-8">
            <div className="mb-8 flex items-end justify-between gap-4">
              <h2 className="section-title">Fresh listings</h2>
              <Link href="/browse" className="text-sm font-semibold text-brand-navy underline-offset-4 hover:underline">See all</Link>
            </div>
            <ul className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
              {fresh.map((l) => (
                <li key={l.id}>
                  <Link href={`/listings/${l.slug}`} className="tile group block h-full overflow-hidden">
                    <div className="relative aspect-square overflow-hidden bg-gray-100">
                      {l.image_urls?.[0] && (
                        <Image src={l.image_urls[0]} alt={l.title} fill className="object-cover transition duration-500 group-hover:scale-105" sizes="(max-width: 1024px) 50vw, 25vw" />
                      )}
                    </div>
                    <div className="p-3 sm:p-4">
                      <h3 className="line-clamp-2 font-display text-base font-bold text-brand-ink">{l.title}</h3>
                      <p className="mt-1 text-sm font-semibold text-brand-navy">
                        {l.price ? `₦${Number(l.price).toLocaleString("en-NG")}` : l.is_service ? "Service" : "Contact for price"}
                      </p>
                      <p className="truncate text-xs text-slate-600">
                        {l.vendor_profiles?.business_name}{l.vendor_profiles?.city ? ` · ${l.vendor_profiles.city}` : ""}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="bg-brand-ink text-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <h2 className="max-w-2xl font-display text-3xl font-extrabold leading-tight sm:text-5xl">
              Sell to people already looking for you
            </h2>
            <ol className="mt-12 grid gap-10 sm:grid-cols-3">
              {[
                { icon: Store, title: "Create your store", text: "Add your business name, location, photos and WhatsApp number." },
                { icon: BadgeCheck, title: "Get verified", text: "We review your details, then your store goes live with a verified badge." },
                { icon: MessageCircle, title: "Get calls and messages", text: "Buyers contact you directly and pay you the way you already accept." },
              ].map((step, i) => (
                <li key={step.title} className="border-t border-white/20 pt-6">
                  <step.icon className="h-8 w-8 text-brand-gold" />
                  <h3 className="mt-4 font-display text-xl font-bold">{i + 1}. {step.title}</h3>
                  <p className="mt-2 text-slate-300">{step.text}</p>
                </li>
              ))}
            </ol>
            <Link href="/auth?type=vendor" className="btn-gold mt-12 h-12 px-7">List your business</Link>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="max-w-2xl text-slate-600">
            DBMartNG is built in Asaba by{" "}
            <Link href="/about#credits" className="font-semibold text-brand-navy underline-offset-4 hover:underline">Gold Dylan</Link>
            , Chief Programmer and Co-CEO, and{" "}
            <Link href="/about#credits" className="font-semibold text-brand-navy underline-offset-4 hover:underline">Brume Kediehor</Link>
            , Co-founder and Co-CEO.
          </p>
        </section>
        <FollowSection className="pb-16 sm:pb-24" />
      </main>
      <Footer />
    </>
  );
}
