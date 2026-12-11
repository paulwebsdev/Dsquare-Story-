import {ImageResponse} from "next/og";
import {createClient} from "@/lib/supabase/server";

export const runtime = "nodejs";
export const revalidate = 3600;

export async function GET(_request: Request, {params}: {params: Promise<{slug: string}>}) {
  const {slug} = await params;
  let title = "Discover a new story";
  let author = "DSquare Stories";
  let coverUrl: string | null = null;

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

  if (coverUrl && /^https:\/\//i.test(coverUrl)) {
    try {
      const cover = await fetch(coverUrl, {signal: AbortSignal.timeout(7000), cache: "force-cache"});
      const type = cover.headers.get("content-type") || "";
      if (cover.ok && type.startsWith("image/")) {
        return new Response(await cover.arrayBuffer(), {
          headers: {
            "Content-Type": type,
            "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
            "X-Content-Type-Options": "nosniff"
          }
        });
      }
    } catch {}
  }

  return new ImageResponse(
    <div style={{width:"1200px",height:"630px",display:"flex",flexDirection:"column",justifyContent:"space-between",padding:"64px",background:"linear-gradient(135deg,#071b3b 0%,#124a91 58%,#0b2448 100%)",color:"white",fontFamily:"Arial"}}>
      <div style={{display:"flex",alignItems:"center",fontSize:28,fontWeight:700,letterSpacing:3}}>DSQUARE STORIES</div>
      <div style={{display:"flex",flexDirection:"column",gap:22,maxWidth:"1000px"}}>
        <div style={{fontSize:22,color:"#bfdbfe",letterSpacing:5}}>A STORY TO GET LOST IN</div>
        <div style={{fontSize:title.length>48?58:76,fontWeight:800,lineHeight:1.12,display:"flex"}}>{title}</div>
        <div style={{fontSize:30,color:"#dbeafe"}}>By {author}</div>
      </div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",fontSize:24,color:"#bfdbfe"}}>
        <span>READ · IMAGINE · BELONG</span><span>dsquarestories.name.ng</span>
      </div>
    </div>,
    {width:1200,height:630,headers:{"Cache-Control":"public, s-maxage=3600, stale-while-revalidate=86400"}}
  );
}
