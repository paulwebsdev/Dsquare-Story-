import {NextRequest,NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
const clean=(value:string)=>value.replace(/[,%()_*]/g," ").replace(/\s+/g," ").trim().slice(0,80);
export async function GET(request:NextRequest){
 const q=clean(request.nextUrl.searchParams.get("q")||"");
 if(q.length<2)return NextResponse.json({stories:[],authors:[],categories:[],tags:[]});
 const db=await createClient(); if(!db)return NextResponse.json({stories:[],authors:[],categories:[],tags:[]});
 const pattern="%"+q+"%";
 const [titleResult,authorResult,categoryResult,tagResult]=await Promise.all([
  db.from("stories").select("id,title,slug,synopsis,cover_image_url,completion_status,author_id,published_at,profiles!stories_author_id_fkey(username,display_name,avatar_url)").eq("status","published").ilike("title",pattern).order("published_at",{ascending:false}).limit(10),
  db.from("profiles").select("id,username,display_name,avatar_url,bio").eq("is_writer",true).or("username.ilike."+pattern+",display_name.ilike."+pattern).limit(6),
  db.from("categories").select("id,name,slug").eq("is_active",true).ilike("name",pattern).limit(6),
  db.from("tags").select("id,name,slug").ilike("name",pattern).limit(8)
 ]);
 const authors=authorResult.data||[]; const authorIds=authors.map(a=>a.id);
 let authorStories:typeof titleResult.data=[];
 if(authorIds.length){const {data}=await db.from("stories").select("id,title,slug,synopsis,cover_image_url,completion_status,author_id,published_at,profiles!stories_author_id_fkey(username,display_name,avatar_url)").eq("status","published").in("author_id",authorIds).order("published_at",{ascending:false}).limit(10);authorStories=data||[];}
 const tagIds=(tagResult.data||[]).map(tag=>tag.id);let tagStories:typeof titleResult.data=[];if(tagIds.length){const {data:tagLinks}=await db.from("story_tags").select("story_id").in("tag_id",tagIds).limit(40);const ids=[...new Set((tagLinks||[]).map(row=>row.story_id))];if(ids.length){const {data}=await db.from("stories").select("id,title,slug,synopsis,cover_image_url,completion_status,author_id,published_at,profiles!stories_author_id_fkey(username,display_name,avatar_url)").eq("status","published").in("id",ids).order("published_at",{ascending:false}).limit(8);tagStories=data||[];}}
 const stories=[...(titleResult.data||[]),...authorStories,...tagStories].filter((story,index,all)=>all.findIndex(item=>item.id===story.id)===index).slice(0,12);
 return NextResponse.json({stories,authors,categories:categoryResult.data||[],tags:tagResult.data||[]},{headers:{"Cache-Control":"private, no-store, max-age=0, must-revalidate"}});
}