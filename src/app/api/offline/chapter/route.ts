import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug") || "").trim();
  const number = Number(url.searchParams.get("number"));
  if (!slug || !Number.isInteger(number) || number < 1) {
    return NextResponse.json({error:"Invalid chapter request."},{status:400});
  }

  const db = await createClient();
  if (!db) return NextResponse.json({error:"Reading service unavailable."},{status:503});

  const {data:story,error:storyError} = await db.from("stories")
    .select("id,title,slug")
    .eq("slug",slug)
    .eq("status","published")
    .maybeSingle();
  if (storyError || !story) return NextResponse.json({error:"Story not found."},{status:404});

  const {data:chapter,error:chapterError} = await db.from("published_chapter_catalog")
    .select("id,chapter_number,title,is_premium")
    .eq("story_id",story.id)
    .eq("chapter_number",number)
    .maybeSingle();
  if (chapterError || !chapter) return NextResponse.json({error:"Chapter not found."},{status:404});
  if (chapter.is_premium) return NextResponse.json({premium:true},{status:403});

  const {data:content,error:contentError} = await db.from("chapters")
    .select("body")
    .eq("id",chapter.id)
    .eq("is_published",true)
    .maybeSingle();
  if (contentError || !content?.body) return NextResponse.json({error:"Chapter content unavailable."},{status:404});

  return NextResponse.json({
    id:chapter.id,
    storyTitle:story.title,
    storySlug:story.slug,
    chapterNumber:chapter.chapter_number,
    title:chapter.title,
    body:content.body,
    savedAt:new Date().toISOString()
  },{headers:{"Cache-Control":"no-store"}});
}
