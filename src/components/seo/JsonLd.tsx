import { SOCIAL_URLS } from "@/lib/social";


/** Serialize JSON-LD safely inside a script element. */
function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/**
 * JSON-LD Structured Data components for DBMartNG SEO.
 *
 * Usage:
 *   import { OrganizationJsonLd, LocalBusinessJsonLd, ... } from "@/components/seo/JsonLd";
 *
 * Add the relevant component inside the <body> of your page/layout.
 * These are server-compatible — no "use client" needed since they don't
 * use React hooks, event handlers, or browser APIs.
 */

export function OrganizationJsonLd() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "DBMartNG",
    url: "https://dbmart.ng",
    logo: "https://dbmart.ng/brand/logo-3d.png",
    description:
      "Nigeria's premier business directory and marketplace platform connecting buyers with verified vendors.",
    alternateName: ["DBMart", "DB Mart", "DBMart Nigeria", "dbmart.ng"],
    foundingDate: "2024",
    founder: [
      {
        "@type": "Person",
        name: "Brume Kediehor",
        alternateName: "Brume Godgift",
        jobTitle: "Co-founder & Co-CEO",
        url: "https://dbmart.ng/about",
      },
      {
        "@type": "Person",
        "@id": "https://dbmart.ng/founders/gold-dylan#person",
        name: "Gold Dylan",
        alternateName: ["Dylan", "Obasi Goodluck Chinedu", "Gold Dylan Obasi"],
        jobTitle: "Co-Founder, Co-CEO & Chief Programmer",
        url: "https://dbmart.ng/founders/gold-dylan",
        worksFor: { "@type": "Organization", name: "DBMartNG", url: "https://dbmart.ng" },
        address: { "@type": "PostalAddress", addressLocality: "Asaba", addressRegion: "Delta", addressCountry: "NG" },
        knowsAbout: ["Web development", "Next.js", "Online marketplaces", "Nigerian e-commerce"],
      },
    ],
    creator: {
      "@type": "Person",
      name: "Gold Dylan",
      jobTitle: "Chief Programmer",
      url: "https://dbmart.ng/founders/gold-dylan",
    },
    address: {
      "@type": "PostalAddress",
      addressCountry: "NG",
    },
    sameAs: SOCIAL_URLS,
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
    />
  );
}

export function WebSiteJsonLd() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "DBMartNG",
    alternateName: ["DBMart", "DBMart Nigeria", "dbmart.ng"],
    url: "https://dbmart.ng",
    inLanguage: "en-NG",
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: "https://dbmart.ng/browse?q={search_term_string}" },
      "query-input": "required name=search_term_string",
    },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />;
}

export function LocalBusinessJsonLd({
  name,
  description,
  url,
  image,
  telephone,
  email,
  address,
  priceRange,
  aggregateRating,
  openingHours,
}: {
  name: string;
  description: string;
  url: string;
  image?: string;
  telephone?: string;
  email?: string;
  address?: string;
  priceRange?: string;
  aggregateRating?: { ratingValue: number; reviewCount: number };
  openingHours?: Record<string, { open: string; close: string }>;
}) {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name,
    description,
    url,
    image: image || "https://dbmart.ng/brand/logo-3d.png",
    "@id": url,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
  };

  if (telephone) schema.telephone = telephone;
  if (email) schema.email = email;
  if (address) schema.address = { "@type": "PostalAddress", streetAddress: address };

  if (aggregateRating) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: aggregateRating.ratingValue,
      reviewCount: aggregateRating.reviewCount,
    };
  }

  if (openingHours) {
    const hoursSpecification = Object.entries(openingHours).map(
      ([day, times]) => ({
        "@type": "OpeningHoursSpecification",
        dayOfWeek: day.charAt(0).toUpperCase() + day.slice(1),
        opens: times.open,
        closes: times.close,
      })
    );
    schema.openingHoursSpecification = hoursSpecification;
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
    />
  );
}

export function ProductJsonLd({
  name,
  description,
  url,
  image,
  price,
  priceCurrency = "NGN",
  category,
}: {
  name: string;
  description: string;
  url: string;
  image?: string;
  price?: number;
  priceCurrency?: string;
  category?: string;
}) {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description,
    url,
    "@id": url,
    category,
  };

  if (image) schema.image = image;

  if (price !== undefined) {
    schema.offers = {
      "@type": "Offer",
      price,
      priceCurrency,
      availability: "https://schema.org/InStock",
      url,
    };
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
    />
  );
}

export function BreadcrumbListJsonLd({
  items,
}: {
  items: { name: string; url: string }[];
}) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
    />
  );
}

export function FAQPageJsonLd({
  questions,
}: {
  questions: { question: string; answer: string }[];
}) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map((q) => ({
      "@type": "Question",
      name: q.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: q.answer,
      },
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
    />
  );
}


/**
 * Product (or Service) markup for a listing, following Google's merchant-listing rules:
 * one offer, values that match what the page shows, real availability, several images.
 * No price is shown on the page as "0", so an offer is only added when a price exists.
 */
export function ListingJsonLd({
  name, description, url, images, price, currency = "NGN", category, isService, sellerName, sellerUrl, city, state, rating,
}: {
  name: string; description: string; url: string; images: string[]; price?: number | null; currency?: string;
  category?: string; isService?: boolean; sellerName?: string; sellerUrl?: string; city?: string | null; state?: string | null;
  rating?: { value: number; count: number } | null;
}) {
  const seller = sellerName ? { "@type": "Organization", name: sellerName, ...(sellerUrl ? { url: sellerUrl } : {}) } : undefined;
  const area = [city, state].filter(Boolean).join(", ");
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": isService ? "Service" : "Product",
    "@id": `${url}#item`,
    name,
    description: description || name,
    url,
    ...(images.length ? { image: images.slice(0, 6) } : {}),
    ...(category ? { category } : {}),
    ...(isService
      ? { ...(seller ? { provider: seller } : {}), ...(area ? { areaServed: area } : {}) }
      : { ...(seller ? { brand: seller } : {}) }),
  };
  if (price && price > 0) {
    schema.offers = {
      "@type": "Offer",
      url,
      price,
      priceCurrency: currency,
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      priceValidUntil: new Date(Date.now() + 90 * 86400_000).toISOString().slice(0, 10),
      ...(seller ? { seller } : {}),
    };
  }
  if (rating && rating.count > 0) {
    schema.aggregateRating = { "@type": "AggregateRating", ratingValue: rating.value, reviewCount: rating.count };
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />;
}
