import { SOCIALS } from "@/lib/social";
import { BrandIcon } from "./SocialIcons";

/** "Join the community" band: one clear reason per platform, one tap to follow. */
export function FollowSection({ className = "" }: { className?: string }) {
  return (
    <section aria-labelledby="follow-heading" className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ${className}`}>
      <div className="rounded-3xl bg-brand-navy px-5 py-10 text-white sm:px-10 sm:py-14">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="follow-heading" className="font-display text-2xl font-extrabold sm:text-4xl">
            Never miss a deal. Join the DBMart community.
          </h2>
          <p className="mt-3 text-sm text-white/70 sm:text-base">
            Be first to see new listings and featured Nigerian vendors.
          </p>
        </div>
        <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SOCIALS.map((s) => (
            <li key={s.key}>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer me"
                className="group flex h-full items-center gap-4 rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10 transition hover:bg-white/[0.14] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-gold"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-white" style={{ background: s.color === "#111111" ? "#000" : s.color }}>
                  <BrandIcon name={s.key} size={24} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{s.label}</span>
                  <span className="block text-xs leading-snug text-white/65">{s.pitch}</span>
                </span>
                <span className="shrink-0 rounded-full bg-brand-gold px-3.5 py-1.5 text-xs font-bold text-brand-navy transition group-hover:scale-105">
                  {s.cta}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
