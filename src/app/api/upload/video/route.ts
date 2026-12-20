/**
 * POST /api/upload/video { name, type, size }
 * Returns a one-time signed upload target so the browser can send the video
 * straight to Supabase Storage (never through our server, so no body-size limit).
 * The path is always inside the signed-in user's own folder.
 */
import { NextResponse } from "next/server";
import { getBearerUser } from "@/lib/auth/server-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeRateLimit } from "@/lib/rate-limit";

const BUCKET = "listing-videos";
const MAX = 50 * 1024 * 1024;
const TYPES: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };

export async function POST(request: Request) {
  const user = await getBearerUser(request);
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const type = String(body?.type ?? "");
  const size = Number(body?.size ?? 0);
  if (!TYPES[type]) return NextResponse.json({ error: "Use an MP4, WebM or MOV video." }, { status: 400 });
  if (!size || size > MAX) return NextResponse.json({ error: "Video is over 50 MB. Use the imgg.fr option for bigger files." }, { status: 400 });
  if (!(await consumeRateLimit(user.id, "video-upload", 20, 60))) {
    return NextResponse.json({ error: "Too many uploads. Try again later." }, { status: 429 });
  }

  const path = `${user.id}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${TYPES[type]}`;
  const db = createAdminClient();
  const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    console.error("[upload/video]", error);
    return NextResponse.json({ error: "Could not start the upload." }, { status: 500 });
  }
  const { data: pub } = db.storage.from(BUCKET).getPublicUrl(path);
  return NextResponse.json({ path, token: data.token, publicUrl: pub.publicUrl });
}
