import type {MetadataRoute} from "next";
import {createClient} from "@/lib/supabase/server";
import {legacyStories} from "@/lib/legacy-stories";
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const base=(process.env.NEXT_PUBLIC_SITE_URL||"https://dsquarestories.name.ng").replace(/\/+$/,"");
 const slugs=["romance","action-adventure","horror","mystery-suspense","fantasy-supernatural","comedy","drama","science-fiction","african-stories","true-life-stories"];
 const staticRoutes:MetadataRoute.Sitemap=[
  {url:base,changeFrequency:"daily",priority:1},
  {url:base+"/discover",changeFrequency:"daily",priority:.9},
  {url:base+"/signup",changeFrequency:"monthly",priority:.8},
  {url:base+"/for-writers",changeFrequency:"monthly",priority:.8},
  {url:base+"/help",changeFrequency:"monthly",priority:.8},
  {url:base+"/advertise",changeFrequency:"monthly",priority:.6},
  {url:base+"/competitions",changeFrequency:"weekly",priority:.7},
  ...["about","contact","privacy","terms"].map(s=>({url:base+"/"+s,changeFrequency:"monthly" as const,priority:.4})),
  ...slugs.map(s=>({url:base+"/categories/"+s,changeFrequency:"weekly" as const,priority:.7})),
  ...legacyStories.map(s=>({url:base+"/story/"+s.slug,changeFrequency:"monthly" as const,priority:.6}))
 ];
 const db=await createClient();if(!db)return staticRoutes;
 const [{data:stories},{data:writers},{data:chapters},{data:readingLists}]=await Promise.all([
  db.from("stories").select("id,slug,updated_at,published_at").eq("status","published").order("published_at",{ascending:false}).limit(5000),
  db.from("profiles").select("username,updated_at").eq("is_writer",true).limit(2000),
  db.from("chapters").select("story_id,chapter_number,updated_at").eq("is_published",true).limit(10000),
  db.from("reading_lists").select("id,updated_at").eq("is_public",true).limit(2000)
 ]);
 const storyRows=stories||[];const chapterStoryIds=[...new Set((chapters||[]).map(c=>c.story_id))];
 const {data:chapterStories}=chapterStoryIds.length?await db.from("stories").select("id,slug").eq("status","published").in("id",chapterStoryIds):{data:[]};
 const slugById=new Map((chapterStories||[]).map(s=>[s.id,s.slug]));
 return [...staticRoutes,
  ...storyRows.map(s=>({url:base+"/story/"+s.slug,lastModified:s.updated_at||s.published_at||undefined,changeFrequency:"weekly" as const,priority:.8})),
  ...(writers||[]).map(w=>({url:base+"/writer/"+w.username,lastModified:w.updated_at||undefined,changeFrequency:"weekly" as const,priority:.6})),
  ...(readingLists||[]).map(list=>({url:base+"/reading-lists/"+list.id,lastModified:list.updated_at||undefined,changeFrequency:"weekly" as const,priority:.5})),
  ...(chapters||[]).flatMap(ch=>{const slug=slugById.get(ch.story_id);return slug?[{url:base+"/story/"+slug+"/chapter/"+ch.chapter_number,lastModified:ch.updated_at||undefined,changeFrequency:"monthly" as const,priority:.6}]:[];})
 ];
}
