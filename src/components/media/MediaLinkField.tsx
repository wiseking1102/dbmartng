"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, Loader2, Plus, X, Film } from "lucide-react";
import { toast } from "sonner";
import { IMGG_URL, isImggUrl } from "@/lib/media";
import { createClient } from "@/lib/supabase/client";

type Props = {
  kind: "image" | "video";
  urls: string[];
  onChange: (urls: string[]) => void;
  max: number;
  /** Image only: also allow uploading straight from the phone (stored on DBMart). */
  allowDirectUpload?: boolean;
  /** Storage bucket for photo uploads (default listing-images). */
  bucket?: string;
  /** One file only: a new upload replaces the old one instead of being blocked. */
  single?: boolean;
};

/**
 * Add photos or videos without typing links.
 *  1. "Upload on imgg.fr" opens imgg.fr in a new tab (this form stays open, nothing is lost).
 *  2. After uploading, copy the link there and come back: this field reads it from the clipboard
 *     and adds it automatically. (imgg.fr has no redirect or API, so the clipboard is the bridge.)
 *  3. "Paste link" and typing a link still work as fallbacks.
 */
export default function MediaLinkField({ kind, urls, onChange, max, bucket, single }: Props) {
  const [waiting, setWaiting] = useState(false);
  const [manual, setManual] = useState("");
  const [uploading, setUploading] = useState(false);
  const urlsRef = useRef(urls);
  urlsRef.current = urls;
  const label = kind === "image" ? "photo" : "video";

  const add = useCallback(
    (raw: string, quiet = false) => {
      const url = raw.trim();
      try {
        const u = new URL(url);
        if (u.protocol !== "https:") throw new Error();
      } catch {
        if (!quiet) toast.error("That doesn't look like a valid https link.");
        return false;
      }
      if (urlsRef.current.includes(url)) {
        if (!quiet) toast.info(`That ${label} is already added.`);
        return false;
      }
      if (urlsRef.current.length >= max) {
        toast.error(`You can add up to ${max} ${label}s.`);
        return false;
      }
      onChange([...urlsRef.current, url]);
      toast.success(`${label[0].toUpperCase()}${label.slice(1)} link added`);
      return true;
    },
    [label, max, onChange]
  );

  const readClipboard = useCallback(
    async (fromButton: boolean) => {
      try {
        const text = (await navigator.clipboard.readText()).trim();
        if (text && isImggUrl(text)) return add(text, true);
        if (fromButton) toast.info("Copy your imgg.fr link first, then tap Paste link.");
      } catch {
        if (fromButton) toast.error("Allow clipboard access, or type the link in the box.");
      }
      return false;
    },
    [add]
  );

  // Coming back from imgg.fr: pick up the copied link automatically.
  useEffect(() => {
    if (!waiting) return;
    const onBack = async () => {
      if (document.visibilityState !== "visible") return;
      if (await readClipboard(false)) setWaiting(false);
    };
    document.addEventListener("visibilitychange", onBack);
    window.addEventListener("focus", onBack);
    return () => {
      document.removeEventListener("visibilitychange", onBack);
      window.removeEventListener("focus", onBack);
    };
  }, [waiting, readClipboard]);

  const openImgg = () => {
    window.open(IMGG_URL, "_blank", "noopener");
    setWaiting(true);
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(files).slice(0, single ? 1 : max - urlsRef.current.length)) {
        const form = new FormData();
        form.append("file", file);
        if (bucket) form.append("bucket", bucket);
        const res = await fetch("/api/upload", { method: "POST", body: form });
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error || "Upload failed.");
        onChange(single ? [json.url] : [...urlsRef.current, json.url]);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleVideos = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(files).slice(0, max - urlsRef.current.length)) {
        if (file.size > 50 * 1024 * 1024) {
          toast.error(`${file.name} is over 50 MB. Use imgg.fr for bigger videos.`);
          continue;
        }
        const res = await fetch("/api/upload/video", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: file.name, type: file.type, size: file.size }),
        });
        const j = await res.json().catch(() => null);
        if (!res.ok) throw new Error(j?.error || "Upload failed.");
        const { error } = await createClient().storage.from("listing-videos").uploadToSignedUrl(j.path, j.token, file, { contentType: file.type });
        if (error) throw new Error("Upload failed. Check your connection and try again.");
        onChange([...urlsRef.current, j.publicUrl]);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const full = !single && urls.length >= max;

  return (
    <div className="space-y-3">
      <label className="press flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-brand-gold px-4 font-semibold text-brand-navy focus-within:ring-2 focus-within:ring-brand-navy">
        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        {uploading ? "Uploading… keep this page open" : kind === "image" ? single ? (urls.length ? "Change photo" : "Upload photo") : "Add photos from your phone" : "Add video from your phone"}
        <input
          type="file"
          accept={kind === "image" ? "image/jpeg,image/png,image/webp,image/gif" : "video/mp4,video/webm,video/quicktime"}
          multiple={!single}
          disabled={uploading || full}
          className="sr-only"
          onChange={(e) => {
            if (kind === "image") handleFiles(e.target.files);
            else handleVideos(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      {kind === "video" && (
        <button
          type="button"
          onClick={openImgg}
          disabled={full}
          className="press flex h-11 w-full items-center justify-center gap-2 rounded-2xl border-2 border-brand-navy/30 px-4 text-sm font-semibold text-brand-navy disabled:opacity-50"
        >
          <ExternalLink className="h-4 w-4" />
          Video over 50 MB? Upload on imgg.fr
        </button>
      )}

      {waiting && (
        <p className="rounded-2xl bg-brand-gold/15 px-4 py-3 text-sm text-brand-navy">
          Upload your {label} on imgg.fr, copy its link, then come back here. We'll add it for you. Nothing on this form is lost.
          <button type="button" onClick={() => readClipboard(true)} className="ml-2 font-semibold underline">
            I copied it
          </button>
        </p>
      )}

      {kind === "video" && (
      <div className="flex gap-2">
        <input
          type="url"
          inputMode="url"
          placeholder={`Or paste a ${label} link`}
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (add(manual)) setManual("");
            }
          }}
          className="min-w-0 flex-1 rounded-2xl border border-gray-200 bg-white px-4 py-3 focus:outline-none focus:ring-2 focus:ring-brand-gold"
        />
        <button
          type="button"
          onClick={() => add(manual) && setManual("")}
          className="press flex items-center rounded-2xl border border-brand-navy/30 px-4 font-semibold text-brand-navy"
        >
          <Plus className="mr-1 h-4 w-4" /> Add
        </button>
      </div>
      )}
      <p className="text-xs text-gray-500">
        Up to {max} {label}s. {kind === "video" ? "Up to 50 MB here (MP4, WebM, MOV). Bigger files: imgg.fr takes up to 100 MB." : "JPEG, PNG, WebP or GIF, up to 5 MB each."}
      </p>

      {urls.length > 0 && (
        <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4">
          {urls.map((url, i) => (
            <div key={url} className="media-preview-enter relative aspect-square overflow-hidden rounded-2xl border border-gray-200 bg-gray-100">
              {kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" onError={(e) => (e.currentTarget.style.opacity = "0.35")} />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-brand-navy">
                  <video src={url} preload="metadata" muted playsInline className="absolute inset-0 h-full w-full object-cover" />
                  <Film className="relative h-6 w-6 drop-shadow" />
                </div>
              )}
              <button
                type="button"
                onClick={() => onChange(urls.filter((_, idx) => idx !== i))}
                aria-label={`Remove ${label} ${i + 1}`}
                className="press absolute right-2 top-2 rounded-full bg-red-600 p-1.5 text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <div className="absolute bottom-0 left-0 right-0 truncate bg-black/50 px-2 py-1 text-[10px] text-white">
                {kind === "image" ? "Photo" : "Video"} {i + 1}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
