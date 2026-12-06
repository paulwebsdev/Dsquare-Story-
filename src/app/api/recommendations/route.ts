import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {legacyStories} from "@/lib/legacy-stories";

type StoryRow={id:string;title:string;slug:string;synopsis:string|null;cover_image_url:string|null;completion_status:string|null;category_id:string|null;author_id:string;published_at:string|null;profiles:{username:string;display_name:string|null;avatar_url:string|null}|{username:string;display_name:string|null;avatar_url:string|null}[]|null};
const relation=(p:StoryRow["profiles"])=>Array.isArray(p)?p[0]||null:p;

export async function GET(){
 const db=await createClient();
 if(!db)return NextResponse.json({stories:[],reason:"unavailable"});
 const {data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({stories:[],reason:"sign-in"});
 const [progress,bookmarks,likes,follows,categories]=await Promise.all([
  db.from("reading_progress").select("story_id,progress_percent,stories(category_id)").eq("user_id",user.id).limit(100),
  db.from("bookmarks").select("story_id,stories(category_id)").eq("user_id",user.id).limit(100),
  db.from("story_likes").select("story_id,stories(category_id)").eq("user_id",user.id).limit(100),
  db.from("follows").select("following_id").eq("follower_id",user.id).limit(500),
  db.from("categories").select("id,slug")
 ]);
 const categoryWeights=new Map<string,number>();
 const addCategory=(row:any,weight:number)=>{const s=Array.isArray(row.stories)?row.stories[0]:row.stories;if(s?.category_id)categoryWeights.set(s.category_id,(categoryWeights.get(s.category_id)||0)+weight);};
 for(const row of progress.data||[])addCategory(row,1+Math.min(2,Number(row.progress_percent||0)/50));
 for(const row of bookmarks.data||[])addCategory(row,3);
 for(const row of likes.data||[])addCategory(row,2);
 const followed=new Set((follows.data||[]).map(row=>row.following_id));
 const seen=new Set([...(progress.data||[]).map(x=>x.story_id),...(bookmarks.data||[]).map(x=>x.story_id),...(likes.data||[]).map(x=>x.story_id)]);
 const {data:rows}=await db.from("stories").select("id,title,slug,synopsis,cover_image_url,completion_status,category_id,author_id,published_at,profiles!stories_author_id_fkey(username,display_name,avatar_url)").eq("status","published").neq("author_id",user.id).order("published_at",{ascending:false}).limit(100);
 const candidates=((rows||[]) as unknown as StoryRow[]).filter(s=>!seen.has(s.id));
 const now=Date.now();
 const ranked=candidates.map(s=>{
  const ageDays=Math.max(0,(now-new Date(s.published_at||now).getTime())/86400000);
  const interest=s.category_id?categoryWeights.get(s.category_id)||0:0;
  const followBonus=followed.has(s.author_id)?7:0;
  const freshness=5/(1+ageDays/5);
  return {...s,author:relation(s.profiles),score:interest+followBonus+freshness};
 }).sort((a,b)=>b.score-a.score);
 const selected:typeof ranked=[];const authorCounts=new Map<string,number>();
 for(const item of ranked){if(selected.length>=12)break;const count=authorCounts.get(item.author_id)||0;if(count>=2)continue;selected.push(item);authorCounts.set(item.author_id,count+1);}
 if(selected.length<12){for(const item of ranked){if(selected.length>=12)break;if(!selected.some(x=>x.id===item.id))selected.push(item);}}
 const dynamicStories=selected.map(({profiles,...s})=>s);
 const slugToId=new Map((categories.data||[]).map(category=>[category.slug,category.id]));
 const legacyUsed=new Set(dynamicStories.map(s=>s.slug));
 const legacyRecommendations=legacyStories.filter(s=>!legacyUsed.has(s.slug)).map(s=>{const categoryId=slugToId.get(s.categorySlug)||null;const interest=categoryId?categoryWeights.get(categoryId)||0:0;const ageDays=Math.max(0,(now-new Date(s.publishedAt||now).getTime())/86400000);return {id:"legacy-"+s.slug,title:s.title,slug:s.slug,synopsis:s.synopsis,cover_image_url:s.coverImageUrl||null,completion_status:null,category_id:categoryId,author_id:"dsquare-stories",author:{username:"dsquare-stories",display_name:"DSquare Stories",avatar_url:null},score:interest+1/(1+ageDays/365)};}).sort((a,b)=>b.score-a.score).slice(0,Math.max(0,12-dynamicStories.length));
 return NextResponse.json({stories:[...dynamicStories,...legacyRecommendations]},{headers:{"Cache-Control":"private, no-store"}});
}
