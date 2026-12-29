import type { Metadata } from "next";
import Link from "next/link";
import Image from "@/components/ui/SafeImage";
import { Search, X, ChevronLeft, ChevronRight, MapPin, BadgeCheck } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { BreadcrumbListJsonLd } from "@/components/seo/JsonLd";
import { ListingCompareButton, ListingCompareDock } from "@/components/listings/ListingCompare";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Public marketplace page: every approved product and service in one place.
 * Server-rendered, URL-driven (?type, ?q, ?category, ?sort, ?page), works without JS.
 * SEO: clean paginated URLs, self-canonical per page, filtered/sorted views noindex,
 * ItemList + Breadcrumb schema, plain <a> links to every listing.
 */

const PAGE_SIZE = 24;
const SITE = "https://dbmart.ng";
type Sp = Record<string, string | string[] | undefined>;
type Type = "all" | "products" | "services";
type Sort = "newest" | "price_asc" | "price_desc";

function read(sp: Sp) {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const priceValue = (raw: string) => {
    if (!raw) return null;
    const parsed = Number(raw.replace(/,/g, ""));
    return Number.isFinite(parsed) && parsed >= 0 ? Math.min(parsed, 1_000_000_000_000) : null;
  };
  const type: Type = one("type") === "products" ? "products" : one("type") === "services" ? "services" : "all";
  const sortRaw = one("sort");
  const sort: Sort = sortRaw === "price_asc" || sortRaw === "price_desc" ? sortRaw : "newest";
  return {
    type,
    sort,
    q: one("q").replace(/[%,()]/g, " ").slice(0, 80).trim(),
    category: one("category").slice(0, 80),
    minPrice: priceValue(one("minPrice")),
    maxPrice: priceValue(one("maxPrice")),
    page: Math.max(1, parseInt(one("page") || "1", 10) || 1),
  };
}

function href(p: { type?: Type; q?: string; category?: string; sort?: Sort; minPrice?: number | null; maxPrice?: number | null; page?: number }) {
  const u = new URLSearchParams();
  if (p.type && p.type !== "all") u.set("type", p.type);
  if (p.q) u.set("q", p.q);
  if (p.category) u.set("category", p.category);
  if (p.sort && p.sort !== "newest") u.set("sort", p.sort);
  if (p.minPrice != null) u.set("minPrice", String(p.minPrice));
  if (p.maxPrice != null) u.set("maxPrice", String(p.maxPrice));
  if (p.page && p.page > 1) u.set("page", String(p.page));
  const s = u.toString();
  return s ? `/listings?${s}` : "/listings";
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<Sp> }): Promise<Metadata> {
  const f = read(await searchParams);
  const label = f.type === "products" ? "Products" : f.type === "services" ? "Services" : "Products and Services";
  const filtered = !!(f.type !== "all" || f.q || f.category || f.sort !== "newest" || f.minPrice != null || f.maxPrice != null);
  const canonical = filtered ? "/listings" : href({ page: f.page });
  return {
    title: `${label} for sale in Nigeria${f.page > 1 && !filtered ? ` (page ${f.page})` : ""}`,
    description: `Browse ${label.toLowerCase()} from verified Nigerian vendors on DBMartNG. See prices, compare sellers and message them directly.`,
    alternates: { canonical },
    robots: filtered ? { index: false, follow: true } : { index: true, follow: true },
  };
}

type Row = {
  id: string; slug: string; title: string; price: number | null; image_urls: string[] | null; is_service: boolean;
  vendor_profiles: { business_name: string; city: string | null; state: string | null; is_verified: boolean } | null;
};

export default async function ListingsPage({ searchParams }: { searchParams: Promise<Sp> }) {
  const f = read(await searchParams);
  const supabase = await createServerSupabaseClient();

  const { data: catData } = await supabase.from("categories").select("id, name, slug").eq("is_active", true).order("name");
  const categories = (catData as unknown as { id: string; name: string; slug: string }[] | null) ?? [];
  const selectedCat = categories.find((c) => c.slug === f.category);

  const base = () => {
    let q = supabase
      .from("listings")
      .select("id, slug, title, price, image_urls, is_service, vendor_profiles ( business_name, city, state, is_verified )", { count: "exact" })
      .eq("status", "approved")
      .not("slug", "is", null);
    if (selectedCat) q = q.eq("category_id", selectedCat.id);
    if (f.q) q = q.ilike("title", `%${f.q}%`);
    if (f.minPrice != null) q = q.gte("price", f.minPrice);
    if (f.maxPrice != null) q = q.lte("price", f.maxPrice);
    return q;
  };

  // Tab counts (respect search/category, ignore the tab itself).
  const countFor = async (isService: boolean) => {
    let q = supabase.from("listings").select("id", { count: "exact", head: true }).eq("status", "approved").not("slug", "is", null).eq("is_service", isService);
    if (selectedCat) q = q.eq("category_id", selectedCat.id);
    if (f.q) q = q.ilike("title", `%${f.q}%`);
    if (f.minPrice != null) q = q.gte("price", f.minPrice);
    if (f.maxPrice != null) q = q.lte("price", f.maxPrice);
    const { count } = await q;
    return count ?? 0;
  };
  const [productCount, serviceCount] = await Promise.all([countFor(false), countFor(true)]);

  let query = base();
  if (f.type === "products") query = query.eq("is_service", false);
  if (f.type === "services") query = query.eq("is_service", true);
  query =
    f.sort === "price_asc" ? query.order("price", { ascending: true, nullsFirst: false })
    : f.sort === "price_desc" ? query.order("price", { ascending: false, nullsFirst: false })
    : query.order("created_at", { ascending: false });
  const from = (f.page - 1) * PAGE_SIZE;
  const { data, count } = await query.range(from, from + PAGE_SIZE - 1);
  const rows = (data as unknown as Row[] | null) ?? [];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const chips: { label: string; to: string }[] = [];
  if (f.q) chips.push({ label: `"${f.q}"`, to: href({ ...f, q: "", page: 1 }) });
  if (selectedCat) chips.push({ label: selectedCat.name, to: href({ ...f, category: "", page: 1 }) });
  if (f.minPrice != null || f.maxPrice != null) {
    const rangeLabel = f.minPrice != null && f.maxPrice != null
      ? `₦${f.minPrice.toLocaleString("en-NG")} – ₦${f.maxPrice.toLocaleString("en-NG")}`
      : f.minPrice != null
        ? `From ₦${f.minPrice.toLocaleString("en-NG")}`
        : `Up to ₦${f.maxPrice!.toLocaleString("en-NG")}`;
    chips.push({ label: rangeLabel, to: href({ ...f, minPrice: null, maxPrice: null, page: 1 }) });
  }

  const tabs: { key: Type; label: string; n: number }[] = [
    { key: "all", label: "All", n: productCount + serviceCount },
    { key: "products", label: "Products", n: productCount },
    { key: "services", label: "Services", n: serviceCount },
  ];

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: rows.map((r, i) => ({ "@type": "ListItem", position: from + i + 1, url: `${SITE}/listings/${r.slug}`, name: r.title })),
  };

  return (
    <>
      <BreadcrumbListJsonLd items={[{ name: "Home", url: SITE }, { name: "Listings", url: `${SITE}/listings` }]} />
      {rows.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, "\\u003c") }} />}
      <Header />
      <ListingCompareDock />
      <main className="pt-20 bg-surface-secondary min-h-screen">
        <section className="bg-gradient-to-r from-brand-navy to-brand-navy-dark py-10 sm:py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
              Products <span className="text-brand-gold">&amp; Services</span>
            </h1>
            <p className="mt-2 max-w-xl text-gray-300">Everything listed on DBMartNG by verified Nigerian vendors.</p>
            <form action="/listings" method="get" className="mt-5 max-w-2xl">
              {f.type !== "all" && <input type="hidden" name="type" value={f.type} />}
              {f.category && <input type="hidden" name="category" value={f.category} />}
              {f.sort !== "newest" && <input type="hidden" name="sort" value={f.sort} />}
              {f.minPrice != null && <input type="hidden" name="minPrice" value={f.minPrice} />}
              {f.maxPrice != null && <input type="hidden" name="maxPrice" value={f.maxPrice} />}
              <div className="relative">
                <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
                <input
                  type="search" name="q" defaultValue={f.q} placeholder="Search products and services..."
                  className="h-12 w-full rounded-xl border border-white/20 bg-white/10 pl-12 pr-4 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-gold"
                />
              </div>
            </form>
          </div>
        </section>

        {/* Sticky tabs + filters */}
        <div className="sticky top-16 z-30 border-b border-black/5 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <nav aria-label="Listing type" className="flex gap-2">
              {tabs.map((t) => (
                <Link
                  key={t.key} href={href({ ...f, type: t.key, page: 1 })} aria-current={f.type === t.key ? "page" : undefined}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${f.type === t.key ? "bg-brand-navy text-white" : "bg-gray-100 text-brand-ink hover:bg-gray-200"}`}
                >
                  {t.label} <span className="opacity-70">{t.n}</span>
                </Link>
              ))}
            </nav>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
              <Link href={href({ ...f, category: "", page: 1 })} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${!f.category ? "border-brand-navy bg-brand-navy/5 text-brand-navy" : "border-gray-200 text-gray-600"}`}>All categories</Link>
              {categories.map((c) => (
                <Link key={c.id} href={href({ ...f, category: c.slug, page: 1 })} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${f.category === c.slug ? "border-brand-navy bg-brand-navy/5 text-brand-navy" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}>{c.name}</Link>
              ))}
            </div>
            <form action="/listings" method="get" className="flex flex-wrap items-center gap-2">
              {f.type !== "all" && <input type="hidden" name="type" value={f.type} />}
              {f.q && <input type="hidden" name="q" value={f.q} />}
              {f.category && <input type="hidden" name="category" value={f.category} />}
              {f.sort !== "newest" && <input type="hidden" name="sort" value={f.sort} />}
              <span className="text-xs font-semibold text-slate-500">Price range (₦)</span>
              <input type="number" min="0" step="100" name="minPrice" defaultValue={f.minPrice ?? ""} placeholder="Minimum" aria-label="Minimum price in naira" className="h-9 w-28 rounded-lg border border-gray-200 bg-white px-3 text-xs text-brand-ink outline-none focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10" />
              <input type="number" min="0" step="100" name="maxPrice" defaultValue={f.maxPrice ?? ""} placeholder="Maximum" aria-label="Maximum price in naira" className="h-9 w-28 rounded-lg border border-gray-200 bg-white px-3 text-xs text-brand-ink outline-none focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10" />
              <button type="submit" className="h-9 rounded-lg bg-brand-navy px-4 text-xs font-semibold text-white transition hover:bg-brand-navy/90">Apply price</button>
            </form>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <p className="mr-auto text-sm text-slate-600">
              <strong className="text-brand-ink">{total.toLocaleString("en-NG")}</strong> {total === 1 ? "result" : "results"}
            </p>
            {chips.map((c) => (
              <Link key={c.label} href={c.to} className="inline-flex items-center gap-1 rounded-full bg-brand-navy/10 px-3 py-1 text-xs font-semibold text-brand-navy">
                {c.label} <X className="h-3 w-3" aria-label="Remove filter" />
              </Link>
            ))}
            <nav aria-label="Sort" className="flex items-center gap-1 text-xs">
              {([["newest", "Newest"], ["price_asc", "Price: low"], ["price_desc", "Price: high"]] as [Sort, string][]).map(([k, l]) => (
                <Link key={k} href={href({ ...f, sort: k, page: 1 })} className={`rounded-full px-3 py-1.5 font-semibold ${f.sort === k ? "bg-brand-gold text-brand-navy" : "text-slate-600 hover:bg-gray-100"}`}>{l}</Link>
              ))}
            </nav>
          </div>

          {rows.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 text-center">
              <p className="font-bold text-brand-ink">No listings match yet</p>
              <p className="mt-1 text-sm text-slate-600">Try another search or clear your filters.</p>
              <Link href="/listings" className="mt-4 inline-block rounded-full bg-brand-gold px-5 py-2 text-sm font-bold text-brand-navy">Clear filters</Link>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
              {rows.map((r, i) => (
                <li key={r.id}>
                  <div className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-lg">
                    <Link href={`/listings/${r.slug}`} className="block min-w-0 flex-1">
                      <div className="relative aspect-square overflow-hidden bg-gray-100">
                        {r.image_urls?.[0] && (
                          <Image src={r.image_urls[0]} alt={r.title} fill priority={i < 4} sizes="(max-width: 768px) 50vw, 25vw" className="object-cover transition duration-500 group-hover:scale-105" />
                        )}
                        <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-brand-navy">{r.is_service ? "Service" : "Product"}</span>
                      </div>
                      <div className="p-3 pb-2">
                        <h2 className="line-clamp-2 text-sm font-bold text-brand-ink">{r.title}</h2>
                        <p className="mt-1 text-sm font-extrabold text-brand-navy">{r.price != null ? `₦${Number(r.price).toLocaleString("en-NG")}` : "Contact for price"}</p>
                        <p className="mt-1 flex items-center gap-1 truncate text-xs text-slate-600">
                          {r.vendor_profiles?.is_verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                          <span className="truncate">{r.vendor_profiles?.business_name}</span>
                        </p>
                        {r.vendor_profiles?.city && (
                          <p className="flex items-center gap-1 truncate text-xs text-slate-500"><MapPin className="h-3 w-3 shrink-0" />{r.vendor_profiles.city}{r.vendor_profiles.state ? `, ${r.vendor_profiles.state}` : ""}</p>
                        )}
                      </div>
                    </Link>
                    <div className="px-3 pb-3">
                      <ListingCompareButton item={{
                        id: r.id,
                        slug: r.slug,
                        title: r.title,
                        price: r.price,
                        isService: r.is_service,
                        vendor: r.vendor_profiles?.business_name ?? "",
                        location: [r.vendor_profiles?.city, r.vendor_profiles?.state].filter(Boolean).join(", "),
                      }} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {pages > 1 && (
            <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-3">
              {f.page > 1 ? (
                <Link rel="prev" href={href({ ...f, page: f.page - 1 })} className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-black/10"><ChevronLeft className="h-4 w-4" />Previous</Link>
              ) : <span />}
              <span className="text-sm text-slate-600">Page {Math.min(f.page, pages)} of {pages}</span>
              {f.page < pages ? (
                <Link rel="next" href={href({ ...f, page: f.page + 1 })} className="inline-flex items-center gap-1 rounded-full bg-brand-navy px-4 py-2 text-sm font-semibold text-white">Next<ChevronRight className="h-4 w-4" /></Link>
              ) : <span />}
            </nav>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
