import Link from "next/link";
import type { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { BreadcrumbListJsonLd } from "@/components/seo/JsonLd";
import { SocialIcons } from "@/components/social/SocialIcons";

const URL = "https://dbmart.ng/founders/gold-dylan";

export const metadata: Metadata = {
  title: "Gold Dylan (Obasi Goodluck Chinedu): Co-Founder, Co-CEO and Chief Programmer of DBMartNG",
  description:
    "Gold Dylan, also known as Obasi Goodluck Chinedu, is the Co-Founder, Co-CEO and Chief Programmer of DBMartNG, a Nigerian multivendor business directory and marketplace based in Asaba, Delta State.",
  alternates: { canonical: "/founders/gold-dylan" },
  openGraph: { type: "profile", url: URL, title: "Gold Dylan: Co-Founder, Co-CEO and Chief Programmer of DBMartNG" },
};

export default function GoldDylanPage() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: URL,
    mainEntity: {
      "@type": "Person",
      "@id": `${URL}#person`,
      name: "Gold Dylan",
      alternateName: ["Dylan", "Obasi Goodluck Chinedu", "Gold Dylan Obasi"],
      jobTitle: "Co-Founder, Co-CEO and Chief Programmer",
      description:
        "Co-Founder, Co-CEO and Chief Programmer of DBMartNG, a Nigerian multivendor business directory and marketplace. Web developer based in Asaba, Delta State, Nigeria.",
      url: URL,
      worksFor: { "@type": "Organization", name: "DBMartNG", url: "https://dbmart.ng" },
      address: { "@type": "PostalAddress", addressLocality: "Asaba", addressRegion: "Delta State", addressCountry: "NG" },
      knowsAbout: ["Web development", "Next.js", "TypeScript", "Online marketplaces", "Nigerian e-commerce"],
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <BreadcrumbListJsonLd
        items={[
          { name: "Home", url: "https://dbmart.ng" },
          { name: "About", url: "https://dbmart.ng/about" },
          { name: "Gold Dylan", url: URL },
        ]}
      />
      <Header />
      <main className="min-h-screen bg-surface-secondary pt-24 pb-20">
        <article className="mx-auto max-w-3xl px-4 sm:px-6">
          <p className="text-sm font-semibold text-brand-gold">Founder of DBMartNG</p>
          <h1 className="mt-1 font-display text-4xl font-extrabold text-brand-ink sm:text-5xl">Gold Dylan</h1>
          <p className="mt-2 text-lg text-slate-600">
            Obasi Goodluck Chinedu · Co-Founder, Co-CEO and Chief Programmer of DBMartNG
          </p>

          <div className="mt-8 space-y-5 text-base leading-relaxed text-brand-ink">
            <p>
              Gold Dylan, whose full name is Obasi Goodluck Chinedu, is the Chief Programmer of DBMartNG. He designed and
              built the platform, and he is also its Co-Founder and Co-CEO. DBMartNG is a Nigerian-first multivendor
              business directory and marketplace where buyers find verified vendors, products and services and message
              them directly.
            </p>
            <p>
              He is a web developer based in Asaba, Delta State, Nigeria. He builds fast, mobile-first products with
              Next.js, TypeScript and Supabase, with payments through Paystack. As one of two superior admins, he also
              oversees DBMartNG&apos;s strategy and day-to-day operations.
            </p>
            <p>
              He is a Medical Laboratory Science student, which gives him a background in pathology and biorisk
              management alongside his work building consumer-facing technology.
            </p>
          </div>

          <h2 className="mt-10 font-display text-xl font-bold text-brand-ink">At a glance</h2>
          <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              ["Also known as", "Dylan, Obasi Goodluck Chinedu"],
              ["Roles", "Co-Founder, Co-CEO, Chief Programmer"],
              ["Company", "DBMartNG (dbmart.ng)"],
              ["Based in", "Asaba, Delta State, Nigeria"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
                <dt className="text-xs font-semibold text-slate-500">{k}</dt>
                <dd className="mt-0.5 font-semibold text-brand-ink">{v}</dd>
              </div>
            ))}
          </dl>

          <h2 className="mt-10 font-display text-xl font-bold text-brand-ink">Follow DBMartNG</h2>
          <div className="mt-3 inline-block rounded-2xl bg-brand-navy p-3">
            <SocialIcons />
          </div>

          <p className="mt-10 text-sm text-slate-600">
            Meet the whole team on the <Link href="/about" className="font-semibold text-brand-navy underline">About page</Link>.
          </p>
        </article>
      </main>
      <Footer />
    </>
  );
}
