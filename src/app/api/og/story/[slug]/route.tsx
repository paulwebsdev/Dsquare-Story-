import sharp from "sharp";
import {createClient} from "@/lib/supabase/server";
import {getLegacyStory} from "@/lib/legacy-stories";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

function escapeXml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[char] || char));
}

export async function GET(_request: Request, {params}: {params: Promise<{slug: string}>}) {
  const {slug} = await params;
  let title = "Discover a new story";
  let author = "DSquare Stories";
  let coverUrl: string | null = null;

  const legacy = getLegacyStory(slug);
  if (legacy) {
    title = legacy.title;
    author = legacy.author || "DSquare Stories";
    coverUrl = legacy.coverImageUrl || null;
  } else {
    try {
      const db = await createClient();
      if (db) {
        const {data} = await db
          .from("stories")
          .select("title,cover_image_url,profiles!stories_author_id_fkey(display_name,username)")
          .eq("slug", slug)
          .eq("status", "published")
          .maybeSingle();
        if (data) {
          title = data.title || title;
          coverUrl = typeof data.cover_image_url === "string" ? data.cover_image_url : null;
          const profile = Array.isArray(data.profiles) ? data.profiles[0] : data.profiles;
          author = profile?.display_name || profile?.username || author;
        }
      }
    } catch {}
  }

  const layers: sharp.OverlayOptions[] = [];
  if (coverUrl && /^https:\/\//i.test(coverUrl)) {
    try {
      const parsed = new URL(coverUrl);
      const allowedHost = parsed.hostname.endsWith(".r2.dev") || parsed.hostname === "blogger.googleusercontent.com";
      if (allowedHost) {
        const response = await fetch(coverUrl, {signal: AbortSignal.timeout(10000), cache: "no-store"});
        const type = response.headers.get("content-type") || "";
        if (response.ok && type.startsWith("image/")) {
          const bytes = Buffer.from(await response.arrayBuffer());
          const cover = await sharp(bytes, {limitInputPixels: 40_000_000})
            .rotate()
            .resize(390, 540, {fit: "contain", background: "#172b49"})
            .jpeg({quality: 88, mozjpeg: true})
            .toBuffer();
          layers.push({input: cover, left: 48, top: 45});
        }
      }
    } catch {}
  }

  const safeTitle = escapeXml(title.length > 58 ? title.slice(0, 55) + "…" : title);
  const safeAuthor = escapeXml(author.length > 42 ? author.slice(0, 39) + "…" : author);
  const titleSize = title.length > 42 ? 43 : title.length > 27 ? 52 : 62;
  const svg = Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#071b3b"/><stop offset="1" stop-color="#174b83"/></linearGradient></defs>
    <rect width="1200" height="630" fill="url(#bg)"/>
    <rect x="32" y="29" width="1136" height="572" rx="28" fill="#ffffff" fill-opacity=".06" stroke="#ffffff" stroke-opacity=".15"/>
    <text x="485" y="105" fill="#bfdbfe" font-family="Arial,sans-serif" font-size="23" font-weight="700" letter-spacing="5">DSQUARE STORIES</text>
    <text x="485" y="190" fill="#93c5fd" font-family="Arial,sans-serif" font-size="18" font-weight="700" letter-spacing="4">A STORY TO GET LOST IN</text>
    <foreignObject x="485" y="220" width="640" height="245"><div xmlns="http://www.w3.org/1999/xhtml" style="color:#ffffff;font-family:Arial,sans-serif;font-size:${titleSize}px;font-weight:800;line-height:1.12;overflow-wrap:anywhere;">${safeTitle}</div></foreignObject>
    <text x="485" y="510" fill="#dbeafe" font-family="Arial,sans-serif" font-size="27">By ${safeAuthor}</text>
    <text x="485" y="558" fill="#bfdbfe" font-family="Arial,sans-serif" font-size="20">READ · IMAGINE · BELONG</text>
    <text x="485" y="584" fill="#bfdbfe" font-family="Arial,sans-serif" font-size="15">dsquarestories.name.ng</text>
  </svg>`);

  const image = await sharp({create:{width:1200,height:630,channels:3,background:"#0b2448"}})
    .composite([{input:svg,left:0,top:0},...layers])
    .jpeg({quality:90,mozjpeg:true})
    .toBuffer();

  return new Response(new Uint8Array(image), {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(image.length),
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      "Content-Disposition": 'inline; filename="dsquare-story-preview.jpg"',
      "X-Content-Type-Options": "nosniff"
    }
  });
}
