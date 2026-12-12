import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {FollowButton} from "@/components/follow-button";
import {ReportProfileButton} from "@/components/report-profile-button";

export const dynamic="force-dynamic";

type StoryRow={id:string;title:string;slug:string;synopsis:string|null;cover_image_url:string|null;published_at:string|null;completion_status:string|null};
type CountRow={story_id:string};
type SlugCountRow={story_slug:string};

export async function generateMetadata({params}:{params:Promise<{username:string}>}){
 const {username}=await params;
 const db=await createClient();
 if(!db)return {title:"Writer"};
 const {data}=await db.from("profiles").select("display_name,username,bio").eq("username",username).maybeSingle();
 const base=(process.env.NEXT_PUBLIC_SITE_URL||"https://dsquarestories.name.ng").replace(/\/+$/,"");
 const title=data?.display_name||data?.username||"Writer";
 const description=data?.bio||"Discover stories by this DSquare Stories writer.";
 return {title,description,alternates:{canonical:base+"/writer/"+username},openGraph:{type:"profile",url:base+"/writer/"+username,title,description,siteName:"DSquare Stories"}};
}

export default async function WriterPage({params}:{params:Promise<{username:string}>}){
 const {username}=await params;
 const db=await createClient();
 if(!db)notFound();
 const {data:profile}=await db.from("profiles").select("id,username,display_name,bio,avatar_url,is_writer,created_at").eq("username",username).maybeSingle();
 if(!profile)notFound();

 const [{data:stories},{count:followers},{data:creatorLevel},{data:announcements},{data:publicLists}]=await Promise.all([
  db.from("stories").select("id,title,slug,synopsis,cover_image_url,published_at,completion_status").eq("author_id",profile.id).eq("status","published").order("published_at",{ascending:false}),
  db.from("follows").select("*",{count:"exact",head:true}).eq("following_id",profile.id),
  db.rpc("get_creator_level_public",{p_creator_id:profile.id}),
  db.from("writer_announcements").select("id,title,message,created_at").eq("writer_id",profile.id).eq("is_published",true).order("created_at",{ascending:false}).limit(10),
  db.from("reading_lists").select("id,name,description,reading_list_items(id,stories(title,slug))").eq("user_id",profile.id).eq("is_public",true).order("created_at",{ascending:false})
 ]);

 const publishedStories=(stories||[]) as StoryRow[];
 const storyIds=publishedStories.map(s=>s.id);
 const slugs=publishedStories.map(s=>s.slug);
 const [storyLikes,storyViews,storyComments,chapterLikes,chapterComments,chapterRows,reviews]=storyIds.length?await Promise.all([
  db.from("story_likes").select("story_id").in("story_id",storyIds),
  db.from("story_views").select("story_id").in("story_id",storyIds),
  db.from("comments").select("story_id").in("story_id",storyIds).eq("status","visible"),
  db.from("chapter_likes").select("story_slug").in("story_slug",slugs),
  db.from("chapter_comments").select("story_slug").in("story_slug",slugs).eq("status","visible"),
  db.from("chapters").select("story_id").in("story_id",storyIds).eq("is_published",true),
  db.from("story_reviews").select("rating").in("story_id",storyIds)
 ]):[{data:[]},{data:[]},{data:[]},{data:[]},{data:[]},{data:[]},{data:[]}];

 const countByStory=new Map<string,{likes:number;views:number;comments:number}>();
 for(const id of storyIds)countByStory.set(id,{likes:0,views:0,comments:0});
 for(const row of (storyLikes.data||[]) as CountRow[]){const value=countByStory.get(row.story_id);if(value)value.likes++;}
 for(const row of (storyViews.data||[]) as CountRow[]){const value=countByStory.get(row.story_id);if(value)value.views++;}
 for(const row of (storyComments.data||[]) as CountRow[]){const value=countByStory.get(row.story_id);if(value)value.comments++;}
 const bySlug=new Map(slugs.map(slug=>[slug,publishedStories.find(s=>s.slug===slug)?.id||""]));
 for(const row of (chapterLikes.data||[]) as SlugCountRow[]){const value=countByStory.get(bySlug.get(row.story_slug)||"");if(value)value.likes++;}
 for(const row of (chapterComments.data||[]) as SlugCountRow[]){const value=countByStory.get(bySlug.get(row.story_slug)||"");if(value)value.comments++;}
 const totalLikes=[...countByStory.values()].reduce((n,x)=>n+x.likes,0);
 const totalViews=[...countByStory.values()].reduce((n,x)=>n+x.views,0);
 const totalComments=[...countByStory.values()].reduce((n,x)=>n+x.comments,0);
 const totalChapters=(chapterRows.data||[]).length;
 const reviewRows=(reviews.data||[]) as {rating:number}[];
 const averageRating=reviewRows.length?reviewRows.reduce((n,r)=>n+Number(r.rating||0),0)/reviewRows.length:0;

 const base=(process.env.NEXT_PUBLIC_SITE_URL||"https://dsquarestories.name.ng").replace(/\/+$/,"");
 const personData={"@context":"https://schema.org","@type":"ProfilePage","url":base+"/writer/"+profile.username,"mainEntity":{"@type":"Person","name":profile.display_name||profile.username,"alternateName":"@"+profile.username,"description":profile.bio||undefined,"image":profile.avatar_url||undefined,"url":base+"/writer/"+profile.username}};

 return <div className="app-page writer-page">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(personData).replace(/</g,"\\u003c")}}/>
  <section className="writer-profile-hero">
   <span className="eyebrow">DSQUARE STORIES WRITER · {creatorLevel?.level_name||"New Writer"}</span>
   <h1>{profile.display_name||profile.username}</h1>
   <p>@{profile.username} · {followers||0} followers · {profile.is_writer?creatorLevel?.level_name||"Writer":"Community member"}</p>
   {profile.bio&&<p>{profile.bio}</p>}
   <div className="writer-profile-actions"><FollowButton profileId={profile.id} initialFollowerCount={followers||0}/><ReportProfileButton profileId={profile.id}/></div>
  </section>

  <section className="app-section writer-public-stats">
   <div className="app-section-heading"><div><span className="eyebrow">COMMUNITY IMPACT</span><h2>Writer activity</h2><p>Engagement across this writer&apos;s published stories and chapters.</p></div></div>
   <div className="analytics-grid">
    <div><strong>{publishedStories.length.toLocaleString()}</strong><span>Published stories</span></div>
    <div><strong>{totalChapters.toLocaleString()}</strong><span>Published chapters</span></div>
    <div><strong>{totalViews.toLocaleString()}</strong><span>Reads / views</span></div>
    <div><strong>{totalLikes.toLocaleString()}</strong><span>Likes received</span></div>
    <div><strong>{totalComments.toLocaleString()}</strong><span>Comments & replies</span></div>
    <div><strong>{averageRating?averageRating.toFixed(1)+" / 5":"—"}</strong><span>Average story rating · {reviewRows.length} reviews</span></div>
   </div>
  </section>

  {announcements&&announcements.length>0&&<section className="app-section"><div className="app-section-heading"><h2>Writer announcements</h2></div><div className="writer-announcement-public-list">{announcements.map(a=><article className="writer-announcement-public" key={a.id}><h3>{a.title}</h3><p>{a.message}</p><small>{new Date(a.created_at).toLocaleDateString()}</small></article>)}</div></section>}

  <section className="app-section"><div className="app-section-heading"><h2>Public reading lists</h2></div>{publicLists?.length?<div className="reading-list-grid">{publicLists.map((list:{id:string;name:string;description:string|null;reading_list_items:{id:string;stories:{title:string;slug:string}|{title:string;slug:string}[]|null}[]})=><article className="reading-list-card" key={list.id}><h3><Link href={"/reading-lists/"+list.id}>{list.name}</Link></h3><p>{list.description||"A collection of stories selected by this reader."}</p><small>{list.reading_list_items?.length||0} stories</small></article>)}</div>:<div className="empty-state">No public reading lists yet.</div>}</section>

  <section className="app-section"><div className="app-section-heading"><div><span className="eyebrow">PUBLISHED WORK</span><h2>Published stories</h2></div></div>{publishedStories.length?<div className="app-story-grid">{publishedStories.map(s=>{const stats=countByStory.get(s.id)||{likes:0,views:0,comments:0};return <article className="app-story-card" key={s.id}><Link href={"/story/"+s.slug}><div className="app-story-cover">{s.cover_image_url?<img src={s.cover_image_url} alt={s.title}/>:<span>✧</span>}</div><div className="app-story-info"><span className="story-status-badge">{s.completion_status==="completed"?"Completed":s.completion_status==="hiatus"?"On hiatus":"Ongoing"}</span><h3>{s.title}</h3><p>{s.synopsis}</p><small>{stats.views.toLocaleString()} reads · {stats.likes.toLocaleString()} likes · {stats.comments.toLocaleString()} comments</small></div></Link></article>;})}</div>:<div className="empty-state">This writer has not published a story yet.</div>}</section>
 </div>;
}
