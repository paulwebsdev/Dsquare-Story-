import {NextRequest,NextResponse} from "next/server";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
const ADMIN_ID="f33ec3d0-bf28-4127-bb3e-c5998f329c56";
async function clients(){
 const session=await createClient();if(!session)return {error:"Authentication unavailable."};
 const {data:{user}}=await session.auth.getUser();
 if(!user||(user.app_metadata?.role!=="admin"&&user.id!==ADMIN_ID))return {error:"Not authorised."};
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return {error:"Server admin configuration is missing."};
 return {admin:createSupabaseClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}}),user};
}
export async function GET(){
 const c=await clients();if("error" in c)return NextResponse.json({error:c.error},{status:401});
 const {data:accounts,error}=await c.admin.from("editorial_author_accounts").select("user_id,is_active").order("created_at");
 if(error)return NextResponse.json({error:error.message},{status:500});
 const ids=(accounts||[]).map(x=>x.user_id);if(!ids.length)return NextResponse.json({authors:[],stories:[],chapters:[],categories:[]});
 const [p,s,ch,cat]=await Promise.all([
  c.admin.from("profiles").select("id,username,display_name").in("id",ids),
  c.admin.from("stories").select("id,author_id,title,slug,synopsis,cover_image_url,category_id,status,completion_status,content_rating,created_at,updated_at").in("author_id",ids).order("updated_at",{ascending:false}),
  c.admin.from("chapters").select("id,story_id,chapter_number,title,body,is_published,is_premium,scheduled_publish_at,created_at").order("chapter_number"),
  c.admin.from("categories").select("id,name").eq("is_active",true).order("display_order")
 ]);
 for(const result of [p,s,ch,cat])if(result.error)return NextResponse.json({error:result.error.message},{status:500});
 return NextResponse.json({authors:(accounts||[]).map(a=>({...a,profile:(p.data||[]).find(x=>x.id===a.user_id)||null})),stories:s.data||[],chapters:ch.data||[],categories:cat.data||[]});
}
export async function POST(request:NextRequest){
 const c=await clients();if("error" in c)return NextResponse.json({error:c.error},{status:401});
 const b=await request.json();
 if(b.kind==="chapter"){
  const story_id=String(b.story_id||"");const title=String(b.title||"").trim();const body=String(b.body||"").trim();
  if(!story_id||!title||body.length<20)return NextResponse.json({error:"Provide a chapter title and at least 20 characters of content."},{status:400});
  const {data:story}=await c.admin.from("stories").select("author_id").eq("id",story_id).maybeSingle();
  const {data:owned}=await c.admin.from("editorial_author_accounts").select("user_id").eq("user_id",story?.author_id||"").maybeSingle();
  if(!owned)return NextResponse.json({error:"Choose a story owned by a managed author."},{status:403});
  const {data:last}=await c.admin.from("chapters").select("chapter_number").eq("story_id",story_id).order("chapter_number",{ascending:false}).limit(1).maybeSingle();
  const {error}=await c.admin.from("chapters").insert({story_id,chapter_number:(last?.chapter_number||0)+1,title,body,is_published:!!b.is_published});
  if(error)return NextResponse.json({error:error.message},{status:400});
  await c.admin.from("admin_audit_logs").insert({admin_id:c.user.id,action:"editorial_chapter_created",target_type:"story",target_id:story_id,details:{title}});
  return NextResponse.json({ok:true});
 }
 const author_id=String(b.author_id||"");const title=String(b.title||"").trim();const synopsis=String(b.synopsis||"").trim();const chapterTitle=String(b.chapter_title||"").trim();const chapterBody=String(b.chapter_body||"").trim();
 if(!author_id||title.length<3||title.length>100||synopsis.length<20||synopsis.length>1200)return NextResponse.json({error:"Choose an author and provide a title and description."},{status:400});
 const {data:owned}=await c.admin.from("editorial_author_accounts").select("user_id").eq("user_id",author_id).maybeSingle();
 if(!owned)return NextResponse.json({error:"Choose one of the managed author accounts."},{status:400});
 const slug=title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,55)+"-"+crypto.randomUUID().slice(0,6);
 const status=b.status==="published"?"published":"draft";
 const {data:story,error}=await c.admin.from("stories").insert({author_id,title,slug,synopsis,category_id:b.category_id||null,cover_image_url:b.cover_image_url||null,status,published_at:status==="published"?new Date().toISOString():null,content_rating:["general","teen","mature"].includes(b.content_rating)?b.content_rating:"general",completion_status:["ongoing","completed","hiatus"].includes(b.completion_status)?b.completion_status:"ongoing"}).select("id").single();
 if(error)return NextResponse.json({error:error.message},{status:400});
 if(chapterTitle||chapterBody){
  if(chapterTitle.length<1||chapterBody.length<20){await c.admin.from("stories").delete().eq("id",story.id);return NextResponse.json({error:"If adding the first chapter, provide both its title and at least 20 characters of content."},{status:400});}
  const {error:chapterError}=await c.admin.from("chapters").insert({story_id:story.id,chapter_number:1,title:chapterTitle,body:chapterBody,is_published:status==="published"});
  if(chapterError){await c.admin.from("stories").delete().eq("id",story.id);return NextResponse.json({error:chapterError.message},{status:400});}
 }
 await c.admin.from("admin_audit_logs").insert({admin_id:c.user.id,action:"editorial_story_created",target_type:"story",target_id:story.id,details:{author_id,title,status}});
 return NextResponse.json({ok:true,story_id:story.id});
}
export async function PATCH(request:NextRequest){
 const c=await clients();if("error" in c)return NextResponse.json({error:c.error},{status:401});
 const b=await request.json();const kind=String(b.kind||"");
 if(kind==="publish_all"){
  const id=String(b.id||"");
  const {data:story}=await c.admin.from("stories").select("id,author_id,title").eq("id",id).maybeSingle();
  if(!story)return NextResponse.json({error:"Story not found."},{status:404});
  const {data:owned}=await c.admin.from("editorial_author_accounts").select("user_id").eq("user_id",story.author_id).maybeSingle();
  if(!owned)return NextResponse.json({error:"This story is not part of a managed author."},{status:403});
  const {count,error:countError}=await c.admin.from("chapters").select("id",{count:"exact",head:true}).eq("story_id",id);
  if(countError)return NextResponse.json({error:countError.message},{status:400});
  if(!count)return NextResponse.json({error:"Add at least one chapter before publishing."},{status:400});
  const now=new Date().toISOString();
  const {error:storyError}=await c.admin.from("stories").update({status:"published",published_at:now,updated_at:now}).eq("id",id);
  if(storyError)return NextResponse.json({error:storyError.message},{status:400});
  const {error:chapterError}=await c.admin.from("chapters").update({is_published:true,scheduled_publish_at:null,updated_at:now}).eq("story_id",id);
  if(chapterError){
   await c.admin.from("stories").update({status:"draft",published_at:null,updated_at:new Date().toISOString()}).eq("id",id);
   return NextResponse.json({error:chapterError.message},{status:400});
  }
  await c.admin.from("admin_audit_logs").insert({admin_id:c.user.id,action:"editorial_story_and_all_chapters_published",target_type:"story",target_id:id,details:{title:story.title,chapter_count:count}});
  return NextResponse.json({ok:true,published_chapters:count});
 }
 if(kind==="chapter"){
  const id=String(b.id||"");const title=String(b.title||"").trim();const body=String(b.body||"").trim();
  if(!id||!title||body.length<20)return NextResponse.json({error:"A chapter title and at least 20 characters of content are required."},{status:400});
  const {data:chapter}=await c.admin.from("chapters").select("id,story_id").eq("id",id).maybeSingle();
  if(!chapter)return NextResponse.json({error:"Chapter not found."},{status:404});
  const {data:story}=await c.admin.from("stories").select("author_id").eq("id",chapter.story_id).maybeSingle();
  const {data:owned}=await c.admin.from("editorial_author_accounts").select("user_id").eq("user_id",story?.author_id||"").maybeSingle();
  if(!owned)return NextResponse.json({error:"This chapter is not part of a managed author's story."},{status:403});
  const {error}=await c.admin.from("chapters").update({title,body,is_published:!!b.is_published,scheduled_publish_at:null,updated_at:new Date().toISOString()}).eq("id",id);
  if(error)return NextResponse.json({error:error.message},{status:400});
  await c.admin.from("admin_audit_logs").insert({admin_id:c.user.id,action:"editorial_chapter_updated",target_type:"chapter",target_id:id,details:{is_published:!!b.is_published}});
  return NextResponse.json({ok:true});
 }
 if(kind==="story"){
  const id=String(b.id||"");const title=String(b.title||"").trim();const synopsis=String(b.synopsis||"").trim();
  const {data:story}=await c.admin.from("stories").select("id,author_id").eq("id",id).maybeSingle();
  if(!story||!title||synopsis.length<20)return NextResponse.json({error:"Story not found or details are incomplete."},{status:400});
  const {data:owned}=await c.admin.from("editorial_author_accounts").select("user_id").eq("user_id",story.author_id).maybeSingle();
  if(!owned)return NextResponse.json({error:"This story is not part of a managed author."},{status:403});
  const status=b.status==="published"?"published":"draft";const completion_status=["ongoing","completed","hiatus"].includes(b.completion_status)?b.completion_status:"ongoing";
  const {error}=await c.admin.from("stories").update({title,synopsis,cover_image_url:b.cover_image_url||null,category_id:b.category_id||null,status,completion_status,published_at:status==="published"?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq("id",id);
  if(error)return NextResponse.json({error:error.message},{status:400});
  await c.admin.from("admin_audit_logs").insert({admin_id:c.user.id,action:"editorial_story_updated",target_type:"story",target_id:id,details:{title,status,completion_status}});
  return NextResponse.json({ok:true});
 }
 return NextResponse.json({error:"Unknown update type."},{status:400});
}
