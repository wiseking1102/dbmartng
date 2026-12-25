"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeftRight, Check, X } from "lucide-react";

type CompareItem = {
  id: string;
  slug: string;
  title: string;
  price: number | null;
  isService: boolean;
  vendor: string;
  location: string;
};

const STORAGE_KEY = "dbmart:listing-compare:v1";
const CHANGE_EVENT = "dbmart:compare-change";
const MAX_ITEMS = 4;

function readItems(): CompareItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is CompareItem =>
      !!item && typeof item === "object" &&
      typeof item.id === "string" && typeof item.slug === "string" &&
      typeof item.title === "string" && typeof item.isService === "boolean"
    ).slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
}

function writeItems(items: CompareItem[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Private browsing or storage restrictions should never break browsing.
  }
}

function useCompareItems() {
  const [items, setItems] = useState<CompareItem[]>([]);
  useEffect(() => {
    const sync = () => setItems(readItems());
    sync();
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return items;
}

export function ListingCompareButton({ item }: { item: CompareItem }) {
  const items = useCompareItems();
  const selected = items.some((entry) => entry.id === item.id);
  const full = items.length >= MAX_ITEMS && !selected;

  const toggle = () => {
    if (selected) {
      writeItems(items.filter((entry) => entry.id !== item.id));
      return;
    }
    if (full) return;
    writeItems([...items, item]);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={full}
      aria-pressed={selected}
      aria-label={selected ? `Remove ${item.title} from comparison` : `Compare ${item.title}`}
      title={full ? `Compare up to ${MAX_ITEMS} listings at a time` : undefined}
      className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold focus-visible:ring-offset-2 ${
        selected
          ? "border-brand-navy bg-brand-navy text-white"
          : full
            ? "cursor-not-allowed border-gray-200 bg-gray-50 text-gray-400"
            : "border-gray-200 bg-white text-brand-navy hover:border-brand-navy hover:bg-brand-navy/5"
      }`}
    >
      {selected ? <Check className="h-3.5 w-3.5" /> : <ArrowLeftRight className="h-3.5 w-3.5" />}
      {selected ? "Added to compare" : full ? "Compare limit reached" : "Compare"}
    </button>
  );
}

export function ListingCompareDock() {
  const items = useCompareItems();
  const [open, setOpen] = useState(false);
  const remove = useCallback((id: string) => writeItems(readItems().filter((item) => item.id !== id)), []);

  if (items.length === 0) return null;

  return (
    <>
      <aside className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-brand-navy p-3 text-white shadow-2xl shadow-black/20 sm:inset-x-6 sm:bottom-5 sm:px-5">
        <div className="min-w-0">
          <p className="text-sm font-bold">Compare listings <span className="ml-1 rounded-full bg-white/15 px-2 py-0.5 text-xs">{items.length}/{MAX_ITEMS}</span></p>
          <p className="mt-0.5 truncate text-xs text-white/65">{items.map((item) => item.title).join(" · ")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" onClick={() => writeItems([])} className="rounded-full px-3 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/10 hover:text-white">Clear</button>
          <button type="button" onClick={() => setOpen(true)} disabled={items.length < 2} className="rounded-full bg-brand-gold px-4 py-2 text-xs font-bold text-brand-navy transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50">Compare now</button>
        </div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="listing-compare-title" className="max-h-[88dvh] w-full max-w-5xl overflow-hidden rounded-t-3xl bg-white text-brand-ink shadow-2xl sm:rounded-3xl">
            <header className="flex items-center justify-between border-b border-gray-100 px-5 py-4 sm:px-7">
              <div>
                <h2 id="listing-compare-title" className="text-lg font-bold">Compare products and services</h2>
                <p className="mt-0.5 text-xs text-gray-500">Side-by-side details from the listings you selected.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close comparison" className="rounded-full p-2 text-gray-500 transition hover:bg-gray-100"><X className="h-5 w-5" /></button>
            </header>
            <div className="overflow-auto p-4 sm:p-6">
              <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                <tbody>
                  {([
                    ["Listing", (item: CompareItem) => item.title],
                    ["Type", (item: CompareItem) => item.isService ? "Service" : "Product"],
                    ["Price", (item: CompareItem) => item.price == null ? "Contact for price" : `₦${Number(item.price).toLocaleString("en-NG")}`],
                    ["Vendor", (item: CompareItem) => item.vendor || "Not provided"],
                    ["Location", (item: CompareItem) => item.location || "Nigeria"],
                  ] as [string, (item: CompareItem) => string][]).map(([label, value]) => (
                    <tr key={label} className="border-b border-gray-100 align-top">
                      <th scope="row" className="w-28 py-4 pr-4 text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</th>
                      {items.map((item) => <td key={item.id} className="max-w-[220px] px-3 py-4 font-medium">{value(item)}</td>)}
                    </tr>
                  ))}
                  <tr>
                    <th scope="row" className="py-4 pr-4 text-xs font-semibold uppercase tracking-wide text-gray-500">Action</th>
                    {items.map((item) => <td key={item.id} className="px-3 py-4"><a href={`/listings/${item.slug}`} className="inline-flex rounded-full bg-brand-navy px-4 py-2 text-xs font-bold text-white transition hover:bg-brand-navy/90">View listing</a></td>)}
                  </tr>
                </tbody>
              </table>
            </div>
            <footer className="flex items-center justify-between border-t border-gray-100 px-5 py-4 sm:px-7">
              <p className="text-xs text-gray-500">Your comparison stays on this device.</p>
              <button type="button" onClick={() => setOpen(false)} className="rounded-full border border-gray-200 px-4 py-2 text-xs font-semibold text-brand-navy transition hover:bg-gray-50">Done</button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
