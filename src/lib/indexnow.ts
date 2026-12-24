/**
 * IndexNow: tells Bing, Yandex, DuckDuckGo-partner engines and others about new or changed
 * URLs the moment they happen. (Google does not use IndexNow; it learns from the sitemap.)
 * The key file lives at /public/<key>.txt. Never throws.
 */
const KEY = "dbmartng9c4e7a21f06b83d5a1e9c7f2b4d68e03";
const HOST = "dbmart.ng";

export async function pingIndexNow(paths: string[]): Promise<void> {
  try {
    const urlList = paths.map((p) => `https://${HOST}${p.startsWith("/") ? p : "/" + p}`);
    if (!urlList.length) return;
    await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    /* best effort */
  }
}
