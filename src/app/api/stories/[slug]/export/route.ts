import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export async function GET(_request:Request,{params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;const db=await createClient();if(!db)return NextResponse.json({error:"Unavailable"},{status:503});
 const {data:story}=await db.from("stories").select("id,title,synopsis,profiles!stories_author_id_fkey(display_name,username)").eq("slug",slug).eq("status","published").maybeSingle();
 if(!story)return NextResponse.json({error:"Story not found"},{status:404});
 const {data:chapters}=await db.from("chapters").select("chapter_number,title,body,is_published,is_premium").eq("story_id",story.id).eq("is_published",true).order("chapter_number",{ascending:true});
 const author=Array.isArray(story.profiles)?story.profiles[0]:story.profiles;
 const parts=[story.title,"By "+(author?.display_name||author?.username||"DSquare Stories"),"",story.synopsis||"", ""];
 for(const chapter of chapters||[]){if(!chapter.body)continue;parts.push("CHAPTER "+chapter.chapter_number+": "+chapter.title,"",chapter.body,"");}
 const text=parts.join("\n").trim()+"\n";
 return new Response(text,{headers:{"Content-Type":"text/plain; charset=utf-8","Content-Disposition":'attachment; filename="'+slug+'.txt"',"Cache-Control":"private, no-store"}});
}
