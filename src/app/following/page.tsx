import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export const metadata={title:"Following"};
type Profile={username:string;display_name:string|null};
type Story={id:string;title:string;slug:string;synopsis:string|null;cover_image_url:string|null;published_at:string|null;author_id:string;profiles:Profile|Profile[]|null};
type Chapter={id:string;chapter_number:number;title:string;created_at:string;stories:{id:string;title:string;slug:string;cover_image_url:string|null}|{id:string;title:string;slug:string;cover_image_url:string|null}[]|null};
type Announcement={id:string;title:string;message:string;created_at:string;writer_id:string};
export default async function FollowingPage(){
 const db=await createClient();if(!db)redirect("/login");
 const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");
 const {data:follows}=await db.from("follows").select("following_id").eq("follower_id",user.id).limit(500);
 const ids=(follows||[]).map(row=>row.following_id);
 if(!ids.length)return <div className="app-page following-page"><section className="library-welcome"><span className="eyebrow">YOUR READING COMMUNITY</span><h1>Following</h1><p>Stories, new chapters and announcements from writers you follow.</p></section><div className="empty-state"><h3>Your community feed is ready</h3><p>Follow writers to see their new stories, chapter releases and announcements here.</p><Link className="button button-dark" href="/discover">Discover writers</Link></div></div>;
 const [{data:stories},{data:announcements},{data:profiles}]=await Promise.all([
  db.from("stories").select("id,title,slug,synopsis,cover_image_url,published_at,author_id,profiles!stories_author_id_fkey(username,display_name)").eq("status","published").in("author_id",ids).order("published_at",{ascending:false}).limit(50),
  db.from("writer_announcements").select("id,title,message,created_at,writer_id").eq("is_published",true).in("writer_id",ids).order("created_at",{ascending:false}).limit(30),
  db.from("profiles").select("id,username,display_name").in("id",ids)
 ]);
 const storyRows=(stories||[]) as unknown as Story[];
 const storyIds=storyRows.map(s=>s.id);
 const {data:chapters}=storyIds.length?await db.from("chapters").select("id,chapter_number,title,created_at,stories!chapters_story_id_fkey!inner(id,title,slug,cover_image_url)").eq("is_published",true).in("story_id",storyIds).order("created_at",{ascending:false}).limit(50):{data:[] as Chapter[]};
 const people=new Map((profiles||[]).map(p=>[p.id,p as {id:string;username:string;display_name:string|null}]));
 const events=[
  ...storyRows.map(s=>{const p=Array.isArray(s.profiles)?s.profiles[0]:s.profiles;return {id:"story-"+s.id,type:"New story",title:s.title,description:s.synopsis||"A writer you follow has published a new story.",href:"/story/"+s.slug,image:s.cover_image_url,by:p?.display_name||p?.username||"A writer you follow",at:s.published_at||new Date(0).toISOString()};}),
  ...((chapters||[]) as unknown as Chapter[]).map(c=>{const s=Array.isArray(c.stories)?c.stories[0]:c.stories;const owner=storyRows.find(x=>x.id===s?.id);const p=owner?(Array.isArray(owner.profiles)?owner.profiles[0]:owner.profiles):null;return {id:"chapter-"+c.id,type:"New chapter",title:"Chapter "+c.chapter_number+": "+c.title,description:s?.title||"A story you follow",href:s?.slug?"/story/"+s.slug+"/chapter/"+c.chapter_number:"/following",image:s?.cover_image_url||null,by:p?.display_name||p?.username||"A writer you follow",at:c.created_at};}),
  ...((announcements||[]) as Announcement[]).map(a=>{const p=people.get(a.writer_id);return {id:"announcement-"+a.id,type:"Writer announcement",title:a.title,description:a.message,href:p?.username?"/writer/"+p.username:"/following",image:null,by:p?.display_name||p?.username||"A writer you follow",at:a.created_at};})
 ].sort((a,b)=>new Date(b.at).getTime()-new Date(a.at).getTime()).slice(0,60);
 return <div className="app-page following-page"><section className="library-welcome"><span className="eyebrow">YOUR READING COMMUNITY</span><h1>Following</h1><p>New stories, chapter releases and announcements from writers you follow.</p></section>{events.length?<section className="app-section"><div className="activity-feed">{events.map(event=><article className="activity-feed-item" key={event.id}><div className="activity-feed-media">{event.image?<img src={event.image} alt="" loading="lazy"/>:<span>{event.type==="Writer announcement"?"✦":event.type==="New chapter"?"§":"✧"}</span>}</div><div className="activity-feed-copy"><span className="eyebrow">{event.type}</span><h2><Link href={event.href}>{event.title}</Link></h2><p>{event.description}</p><small>By {event.by} · {new Date(event.at).toLocaleString()}</small><Link className="text-link" href={event.href}>Open update →</Link></div></article>)}</div></section>:<div className="empty-state"><h3>No new updates yet</h3><p>When writers you follow publish stories, chapters or announcements, their activity will appear here.</p><Link className="button button-dark" href="/discover">Discover more writers</Link></div>}</div>;
}
