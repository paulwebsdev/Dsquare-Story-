import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {legacyStories} from "@/lib/legacy-stories";

type Profile={username:string;display_name:string|null;avatar_url:string|null;created_at?:string|null};
type StoryRow={id:string;title:string;slug:string;synopsis:string|null;cover_image_url:string|null;completion_status:string|null;category_id:string|null;author_id:string;published_at:string|null;profiles:Profile|Profile[]|null};
const relation=(p:StoryRow["profiles"])=>Array.isArray(p)?p[0]||null:p;

export async function GET(){
 const db=await createClient();
 if(!db)return NextResponse.json({stories:[],reason:"unavailable"});
 const {data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({stories:[],reason:"sign-in"});

 const [progress,bookmarks,likes,follows,history,categories]=await Promise.all([
  db.from("reading_progress").select("story_id,progress_percent,stories(category_id)").eq("user_id",user.id).limit(150),
  db.from("bookmarks").select("story_id,stories(category_id)").eq("user_id",user.id).limit(150),
  db.from("story_likes").select("story_id,stories(category_id)").eq("user_id",user.id).limit(150),
  db.from("follows").select("following_id").eq("follower_id",user.id).limit(500),
  db.from("reading_history").select("story_id,progress_percent,completed_at,stories(category_id)").eq("user_id",user.id).order("last_read_at",{ascending:false}).limit(150),
  db.from("categories").select("id,slug")
 ]);

 const categoryWeights=new Map<string,number>();
 const addCategory=(row:{stories:unknown},weight:number)=>{const story=Array.isArray(row.stories)?row.stories[0]:row.stories as {category_id?:string|null}|null;if(story?.category_id)categoryWeights.set(story.category_id,(categoryWeights.get(story.category_id)||0)+weight);};
 for(const row of progress.data||[])addCategory(row,1+Math.min(2,Number(row.progress_percent||0)/50));
 for(const row of bookmarks.data||[])addCategory(row,4);
 for(const row of likes.data||[])addCategory(row,3);
 for(const row of history.data||[])addCategory(row,1+Math.min(2,Number(row.progress_percent||0)/50));

 const followed=new Set((follows.data||[]).map(row=>row.following_id));
 const interacted=[...(progress.data||[]),...(bookmarks.data||[]),...(likes.data||[]),...(history.data||[])];
 const seen=new Set(interacted.map(row=>row.story_id));
 const interestStoryIds=[...seen].slice(0,250);
 const [interestTags,candidateResult,trendingResult]=await Promise.all([
  interestStoryIds.length?db.from("story_tags").select("tag_id,story_id").in("story_id",interestStoryIds):Promise.resolve({data:[] as {tag_id:string;story_id:string}[]}),
  db.from("stories").select("id,title,slug,synopsis,cover_image_url,completion_status,category_id,author_id,published_at,profiles!stories_author_id_fkey(username,display_name,avatar_url,created_at)").eq("status","published").neq("author_id",user.id).order("published_at",{ascending:false}).limit(180),
  db.rpc("get_trending_stories",{p_limit:24})
 ]);
 const tagWeights=new Map<string,number>();
 for(const row of interestTags.data||[])tagWeights.set(row.tag_id,(tagWeights.get(row.tag_id)||0)+1.5);
 const candidates=((candidateResult.data||[]) as unknown as StoryRow[]).filter(story=>!seen.has(story.id));
 const candidateIds=candidates.map(story=>story.id);
 const candidateAuthors=[...new Set(candidates.map(story=>story.author_id))];
 const [candidateTags,authorStoryRows,authorFollowRows]=await Promise.all([
  candidateIds.length?db.from("story_tags").select("story_id,tag_id").in("story_id",candidateIds):Promise.resolve({data:[] as {story_id:string;tag_id:string}[]}),
  candidateAuthors.length?db.from("stories").select("author_id").eq("status","published").in("author_id",candidateAuthors).limit(5000):Promise.resolve({data:[] as {author_id:string}[]}),
  candidateAuthors.length?db.from("follows").select("following_id").in("following_id",candidateAuthors).limit(10000):Promise.resolve({data:[] as {following_id:string}[]})
 ]);
 const authorStoryCounts=new Map<string,number>();
 for(const row of authorStoryRows.data||[])authorStoryCounts.set(row.author_id,(authorStoryCounts.get(row.author_id)||0)+1);
 const authorFollowerCounts=new Map<string,number>();
 for(const row of authorFollowRows.data||[])authorFollowerCounts.set(row.following_id,(authorFollowerCounts.get(row.following_id)||0)+1);
 const storyTagWeights=new Map<string,number>();
 for(const row of candidateTags.data||[])storyTagWeights.set(row.story_id,(storyTagWeights.get(row.story_id)||0)+(tagWeights.get(row.tag_id)||0));
 const trendScores=new Map<string,number>();
 for(const row of (trendingResult.data||[]) as {id:string;trending_score:number}[])trendScores.set(row.id,Math.max(0,Number(row.trending_score)||0));
 const maxTrend=Math.max(1,...trendScores.values());
 const now=Date.now();
 const ranked=candidates.map(story=>{
  const ageDays=Math.max(0,(now-new Date(story.published_at||now).getTime())/86400000);
  const categoryScore=story.category_id?categoryWeights.get(story.category_id)||0:0;
  const tagScore=storyTagWeights.get(story.id)||0;
  const followScore=followed.has(story.author_id)?8:0;
  const authorStoryCount=authorStoryCounts.get(story.author_id)||0;
  const authorFollowerCount=authorFollowerCounts.get(story.author_id)||0;
  // Small discovery boosts give newer writers a fair chance without replacing reader-interest signals.
  const newWriterScore=authorStoryCount<=3?4:0;
  const risingWriterScore=authorFollowerCount>=10&&authorFollowerCount<1000?2:0;
  const freshness=6/(1+ageDays/5);
  const communityScore=((trendScores.get(story.id)||0)/maxTrend)*5;
  const score=categoryScore+tagScore+followScore+newWriterScore+risingWriterScore+freshness+communityScore;
  const reason=followScore>0?"Because you follow this writer":tagScore>0||categoryScore>0?"Based on stories you enjoy":newWriterScore>0?"Discover an emerging writer":risingWriterScore>0?"A writer gaining community interest":communityScore>=2?"Readers are enjoying this story":"A fresh discovery";
  return {...story,author:relation(story.profiles),score,recommendation_reason:reason};
 }).sort((a,b)=>b.score-a.score||new Date(b.published_at||0).getTime()-new Date(a.published_at||0).getTime());

 // Keep the feed varied: no more than two stories from one writer in the first pass.
 const selected:typeof ranked=[];
 const authorCounts=new Map<string,number>();
 for(const item of ranked){if(selected.length>=12)break;const count=authorCounts.get(item.author_id)||0;if(count>=2)continue;selected.push(item);authorCounts.set(item.author_id,count+1);}
 if(selected.length<12){for(const item of ranked){if(selected.length>=12)break;if(!selected.some(x=>x.id===item.id))selected.push(item);}}

 const dynamicStories=selected.map(({profiles,...story})=>story);
 const slugToId=new Map((categories.data||[]).map(category=>[category.slug,category.id]));
 const legacyUsed=new Set(dynamicStories.map(story=>story.slug));
 const legacyRecommendations=legacyStories.filter(story=>!legacyUsed.has(story.slug)).map(story=>{
  const categoryId=slugToId.get(story.categorySlug)||null;
  const interest=categoryId?categoryWeights.get(categoryId)||0:0;
  const ageDays=Math.max(0,(now-new Date(story.publishedAt||now).getTime())/86400000);
  return {id:"legacy-"+story.slug,title:story.title,slug:story.slug,synopsis:story.synopsis,cover_image_url:story.coverImageUrl||null,completion_status:null,category_id:categoryId,author_id:"dsquare-stories",author:{username:"dsquare-stories",display_name:"DSquare Stories",avatar_url:null},recommendation_reason:interest>0?"From a genre you enjoy":"From the DSquare original archive",score:interest+1/(1+ageDays/365)};
 }).sort((a,b)=>b.score-a.score).slice(0,Math.max(0,12-dynamicStories.length));

 return NextResponse.json({stories:[...dynamicStories,...legacyRecommendations]},{headers:{"Cache-Control":"private, no-store"}});
}
