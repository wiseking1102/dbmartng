import Link from "next/link";
import type { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

const URL = "https://www.dbmart.ng/founders/gold-dylan";
const WHATSAPP = "https://wa.me/2348102359015";

export const metadata: Metadata = {
  title: "Gold Dylan (Obasi Goodluck) | Founder, Builder & Entrepreneur",
  description:
    "Meet Gold Dylan, also known as Obasi Goodluck: a Nigerian founder, technology enthusiast and builder behind DBMart Nigeria, with interests in education, creativity and purposeful innovation.",
  alternates: { canonical: URL },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  openGraph: {
    type: "profile",
    url: URL,
    title: "Gold Dylan | Founder, Builder & Entrepreneur",
    description:
      "The story, ventures, work and public profiles of Gold Dylan (Obasi Goodluck).",
    siteName: "DBMart Nigeria",
    locale: "en_NG",
  },
  twitter: {
    card: "summary",
    title: "Gold Dylan | Founder, Builder & Entrepreneur",
    description:
      "Meet Gold Dylan (Obasi Goodluck), founder, creative thinker and builder behind DBMart Nigeria.",
  },
};

const socials = [
  { name: "Instagram", handle: "@heis_dylannn", href: "https://www.instagram.com/heis_dylannn/" },
  { name: "TikTok", handle: "@golddylan", href: "https://www.tiktok.com/@golddylan" },
  { name: "Snapchat", handle: "@wiseking_goody", href: "https://www.snapchat.com/add/wiseking_goody" },
  { name: "Facebook", handle: "Gold Dylan on Facebook", href: "https://www.facebook.com/share/1FL6W6syxQ/" },
  { name: "GitHub", handle: "@wiseking1102", href: "https://github.com/wiseking1102" },
];

const schema = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  name: "Gold Dylan | Founder, Builder & Entrepreneur",
  url: URL,
  description:
    "The official founder profile of Gold Dylan (Obasi Goodluck), covering his background, ventures, work and public profiles.",
  mainEntity: {
    "@type": "Person",
    "@id": `${URL}#person`,
    name: "Gold Dylan",
    alternateName: ["Obasi Goodluck", "Obasi Goodluck Chinedu", "Dylan"],
    url: URL,
    jobTitle: ["Founder", "Technology Entrepreneur", "Builder"],
    description:
      "Nigerian founder and builder interested in technology, entrepreneurship, education and creative problem-solving. Associated with DBMart Nigeria and developing projects including StudyFlect.",
    email: "obasigood04@gmail.com",
    sameAs: [
      "https://www.instagram.com/heis_dylannn/",
      "https://www.tiktok.com/@golddylan",
      "https://www.snapchat.com/add/wiseking_goody",
      "https://www.facebook.com/share/1FL6W6syxQ/",
      "https://github.com/wiseking1102",
    ],
    worksFor: {
      "@type": "Organization",
      name: "DBMart Nigeria",
      url: "https://dbmart.ng",
    },
    knowsAbout: [
      "Entrepreneurship",
      "Technology",
      "Web development",
      "Online marketplaces",
      "Education technology",
      "Creative problem-solving",
    ],
  },
};

const principles = [
  {
    title: "Consistency over motivation",
    text: "Meaningful progress comes from continuing to show up, learn and improve, even when the excitement of starting something has passed.",
  },
  {
    title: "Think deeply, act deliberately",
    text: "Good ideas deserve careful thought. Decisions should have direction, and actions should be intentional.",
  },
  {
    title: "Build more than you announce",
    text: "The work should have room to grow before the noise begins. Results are more meaningful than constant announcements.",
  },
];

export default function GoldDylanPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <Header />
      <main className="min-h-screen bg-surface-secondary pb-20 pt-24">
        <article className="mx-auto max-w-5xl px-4 sm:px-6">
          <nav aria-label="Breadcrumb" className="mb-8 text-sm text-slate-500">
            <Link href="/" className="transition hover:text-brand-navy">Home</Link>
            <span className="mx-2">/</span>
            <Link href="/founders" className="transition hover:text-brand-navy">Founders</Link>
            <span className="mx-2">/</span>
            <span className="text-slate-700">Gold Dylan</span>
          </nav>

          <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
            <div className="relative isolate overflow-hidden bg-[#101b2d] px-6 py-14 text-white sm:px-12 sm:py-20">
              <div aria-hidden="true" className="absolute -right-20 -top-28 h-80 w-80 rounded-full border border-white/10" />
              <div aria-hidden="true" className="absolute -right-5 -top-12 h-52 w-52 rounded-full border border-white/10" />
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-amber-300">Founder profile · DBMart Nigeria</p>
              <h1 className="mt-5 max-w-3xl text-5xl font-extrabold tracking-tight sm:text-7xl">Gold Dylan</h1>
              <p className="mt-3 text-lg text-slate-300 sm:text-xl">Obasi Goodluck Chinedu</p>
              <p className="mt-7 max-w-2xl text-base leading-8 text-slate-200 sm:text-lg">
                Founder, technology enthusiast and creative builder. Exploring ideas, building useful products and learning through the process.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <a href="#ventures" className="rounded-full bg-amber-300 px-6 py-3 text-sm font-bold text-slate-950 transition hover:-translate-y-0.5 hover:bg-amber-200">Explore my ventures</a>
                <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10">Connect on WhatsApp</a>
              </div>
            </div>

            <div className="grid gap-8 px-6 py-9 sm:grid-cols-3 sm:px-12">
              {[
                ["Known as", "Gold Dylan"],
                ["Focus", "Technology · Entrepreneurship · Creativity"],
                ["Based in", "Nigeria"],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
                  <p className="mt-2 font-semibold text-slate-900">{value}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-12 grid gap-10 lg:grid-cols-[1.5fr_0.8fr]">
            <div className="space-y-7">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-700">The person behind the name</p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">A mind that builds. An ambition that evolves.</h2>
              </div>
              <div className="space-y-5 text-base leading-8 text-slate-700">
                <p>
                  Gold Dylan is the public identity of Obasi Goodluck Chinedu: a curious, ambitious and continually evolving individual with interests across technology, entrepreneurship, creativity, education and personal development.
                </p>
                <p>
                  The interest is not simply in having ideas, but in understanding what it takes to bring them to life. That means asking questions, exploring possibilities, learning new skills, solving problems and being willing to work through the details that turn an idea into something people can actually use.
                </p>
                <p>
                  He enjoys moving between different kinds of thinking: the logic and structure involved in technology, the imagination required for creative work, and the practical decisions involved in building a venture. Each discipline offers a different way to understand problems and create something useful.
                </p>
                <p>
                  His journey is also shaped by education. Alongside his work on digital projects and businesses, he studies Medical Laboratory Science. The experience of learning in a scientific field sits alongside his interest in technology and building, reinforcing the importance of curiosity, careful thinking and continuous improvement.
                </p>
                <p>
                  Gold Dylan does not see the journey as a finished success story. It is a work in progress: new skills to develop, ideas to test, projects to improve and opportunities to explore. The aim is to keep growing while creating work that has value beyond the person who started it.
                </p>
              </div>
            </div>

            <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700">At a glance</p>
              <h2 className="mt-3 text-2xl font-bold text-slate-950">A few things to know</h2>
              <dl className="mt-6 space-y-5">
                {[
                  ["Name", "Obasi Goodluck Chinedu"],
                  ["Public name", "Gold Dylan"],
                  ["Work", "Founder · Builder · Creative thinker"],
                  ["Field of study", "Medical Laboratory Science"],
                  ["Country", "Nigeria"],
                ].map(([label, value]) => (
                  <div key={label} className="border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
                    <dd className="mt-1.5 font-semibold leading-6 text-slate-900">{value}</dd>
                  </div>
                ))}
              </dl>
            </aside>
          </section>

          <section id="ventures" className="mt-16 scroll-mt-28">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-700">Ideas in motion</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Ventures & projects</h2>
            <p className="mt-4 max-w-2xl leading-7 text-slate-600">Different projects, connected by a shared interest in creating useful things and making ideas practical.</p>
            <div className="mt-7 grid gap-5 md:grid-cols-2">
              <article className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700">Marketplace · Entrepreneurship</p>
                <h3 className="mt-3 text-2xl font-bold text-slate-950">DBMart Nigeria</h3>
                <p className="mt-3 leading-7 text-slate-600">An online marketplace and business directory connecting buyers with vendors, helping people discover products and services from different businesses in one place.</p>
                <p className="mt-5 text-sm font-semibold text-slate-800">Co-Founder · Co-CEO · Chief Programmer</p>
                <a href="https://dbmart.ng" className="mt-5 inline-flex font-semibold text-brand-navy underline decoration-amber-400 underline-offset-4" target="_blank" rel="noopener noreferrer">Visit DBMart Nigeria <span aria-hidden="true" className="ml-2">↗</span></a>
              </article>
              <article className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700">Education · Technology</p>
                <h3 className="mt-3 text-2xl font-bold text-slate-950">StudyFlect</h3>
                <p className="mt-3 leading-7 text-slate-600">An educational technology project focused on helping students prepare for examinations through structured practice, computer-based testing and more useful learning feedback.</p>
                <p className="mt-5 text-sm font-semibold text-slate-800">Founder · Product builder</p>
                <a href="https://github.com/wiseking1102/studyflect" className="mt-5 inline-flex font-semibold text-brand-navy underline decoration-amber-400 underline-offset-4" target="_blank" rel="noopener noreferrer">Explore the project on GitHub <span aria-hidden="true" className="ml-2">↗</span></a>
              </article>
            </div>
            <div className="mt-5 rounded-3xl border border-dashed border-slate-300 bg-white/70 p-6 text-sm leading-7 text-slate-600">
              More experiments, independent projects and future ventures will be added here as they become ready to share.
            </div>
          </section>

          <section className="mt-16">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-700">How I approach the work</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Personal principles</h2>
            <div className="mt-7 grid gap-5 md:grid-cols-3">
              {principles.map((item, index) => (
                <article key={item.title} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <p className="text-sm font-bold text-amber-700">0{index + 1}</p>
                  <h3 className="mt-4 text-xl font-bold leading-7 text-slate-950">{item.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-slate-600">{item.text}</p>
                </article>
              ))}
            </div>
            <blockquote className="mt-6 rounded-3xl bg-[#101b2d] px-7 py-9 text-center text-white sm:px-12">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-300">A personal reminder</p>
              <p className="mt-4 text-2xl font-semibold sm:text-3xl">“Wisdom is attained by silence.”</p>
            </blockquote>
          </section>

          <section className="mt-16 rounded-[2rem] border border-slate-200 bg-white p-7 shadow-sm sm:p-10">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-700">Around the web</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">Find Gold Dylan online</h2>
            <p className="mt-3 max-w-2xl leading-7 text-slate-600">Follow along for updates, creative work, projects and moments from the journey.</p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {socials.map((social) => (
                <a key={social.name} href={social.href} target="_blank" rel="noopener noreferrer" className="group flex items-center justify-between rounded-2xl border border-slate-200 px-5 py-4 transition hover:border-amber-400 hover:bg-amber-50/50">
                  <span><span className="block font-semibold text-slate-950">{social.name}</span><span className="mt-1 block text-sm text-slate-500">{social.handle}</span></span>
                  <span aria-hidden="true" className="text-lg text-slate-400 transition group-hover:translate-x-1 group-hover:text-amber-700">↗</span>
                </a>
              ))}
            </div>
          </section>

          <section id="contact" className="mt-10 rounded-[2rem] bg-[#101b2d] p-7 text-white sm:p-10">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-300">Get in touch</p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Have an idea or an opportunity?</h2>
            <p className="mt-4 max-w-2xl leading-7 text-slate-300">For business enquiries, collaborations, thoughtful conversations or questions about my work, feel free to reach out.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="rounded-full bg-amber-300 px-6 py-3 font-bold text-slate-950 transition hover:bg-amber-200">Message on WhatsApp</a>
              <a href="mailto:obasigood04@gmail.com" className="rounded-full border border-white/30 px-6 py-3 font-semibold text-white transition hover:bg-white/10">Send an email</a>
            </div>
            <p className="mt-5 text-sm text-slate-400">Email: obasigood04@gmail.com</p>
          </section>

          <p className="mx-auto mt-10 max-w-2xl text-center text-sm leading-7 text-slate-500">Still learning. Still building. Still becoming.</p>
        </article>
      </main>
      <Footer />
    </>
  );
}
