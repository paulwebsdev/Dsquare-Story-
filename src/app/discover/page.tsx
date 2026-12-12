import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import {AdPlacement} from "@/components/ad-placement";
import {SearchExperience} from "@/components/search-experience";
import {legacyStories} from "@/lib/legacy-stories";
import {NewVoices} from "@/components/new-voices";
import {PopularWriters} from "@/components/popular-writers";
import {CommunityReadingLists} from "@/components/community-reading-lists";
export const dynamic="force-dynamic";
export const metadata={title:"Discover stories and writers"};
const cats=[["Romance","romance"],["Action & Adventure","action-adventure"],["Horror","horror"],["Mystery & Suspense","mystery-suspense"],["Fantasy & Supernatural","fantasy-supernatural"],["Comedy","comedy"],["Drama","drama"],["Science Fiction","science-fiction"],["African Stories","african-stories"],["True-Life Stories","true-life-stories"]];
export default async function Discover({searchParams}:{searchParams:Promise<{q?:string}>}){
 const {q=""}=await searchParams;const term=q.trim().slice(0,80);const db=await createClient();
 let stories:{id:string;title:string;slug:string;synopsis:string|null;cover_image_url:string|null;completion_status?:string}[]=[];
 type TrendingStory={id:string;title:string;slug:string;synopsis:string|null;cover_image_url:string|null;completion_status?:string;published_at:string|null;author_username:string|null;author_display_name:string|null;author_avatar_url:string|null;trending_score:number};
 let trending:TrendingStory[]=[];
 type LovedStory={id:string;title:string;slug:string;synopsis:string|null;cover_image_url:string|null;completion_status:string|null;author_display_name:string|null;author_username:string|null;likes:number};
 let loved:LovedStory[]=[];
 let promoted:typeof stories=[];
 if(db&&!term){
  const [recentResult,trendingResult,lovedResult,boostResult]=await Promise.all([
   db.from("stories").select("id,title,slug,synopsis,cover_image_url,completion_status").eq("status","published").order("published_at",{ascending:false}).limit(12),
   db.rpc("get_trending_stories",{p_limit:8}),
   db.rpc("get_most_loved_stories",{p_limit:8}),
   db.from("story_boosts").select("story_id").eq("status","active").gt("ends_at",new Date().toISOString()).order("starts_at",{ascending:false}).limit(8)
  ]);
  stories=recentResult.data||[];
  trending=(trendingResult.data||[]) as TrendingStory[];
  loved=(lovedResult.data||[]) as LovedStory[];
  const ids=[...new Set((boostResult.data||[]).map(row=>row.story_id))];
  if(ids.length){const {data}=await db.from("stories").select("id,title,slug,synopsis,cover_image_url,completion_status").in("id",ids).eq("status","published");promoted=(data||[]).map(s=>({...s}));promoted.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));}
 }
 const promotedIds=new Set(promoted.map(s=>s.id));const recent=stories.filter(s=>!promotedIds.has(s.id));
 const archive=legacyStories.slice(0,12);
 return <div className="app-page"><section className="discover-hero"><span className="eyebrow">THE DSQUARE STORY UNIVERSE</span><h1>Find a story that feels like yours.</h1><p>Explore new voices, unexpected worlds and writers worth following.</p><SearchExperience initialQuery={term}/></section>
 <section className="section"><div className="section-heading"><h2>Browse categories</h2></div><div className="discover-categories">{cats.map(c=><Link className="discover-category" href={"/categories/"+c[1]} key={c[1]}><strong>{c[0]}</strong></Link>)}</div></section>
 <section className="section"><AdPlacement placement="discover"/></section><section className="app-section people-discovery-link"><div className="section-heading"><div><span className="eyebrow">MEET THE COMMUNITY</span><h2>Find people to follow</h2><p>Discover writers and readers, open their profiles and follow the people whose stories and interests you enjoy.</p></div><Link className="button button-dark" href="/people">Explore people →</Link></div></section>
 {!term&&promoted.length>0&&<section className="app-section"><div className="section-heading"><div><span className="eyebrow">PAID STORY PROMOTION</span><h2>Promoted stories</h2><p>These writers used D-Coin boosts to increase their stories’ visibility.</p></div></div><div className="app-story-grid discover-grid">{promoted.map(s=><article className="app-story-card" key={"boost-"+s.id}><Link href={"/story/"+s.slug} className="app-story-cover">{s.cover_image_url?<img decoding="async" src={s.cover_image_url} alt={s.title} loading="lazy"/>:"✧"}</Link><div className="app-story-info"><h3><Link href={"/story/"+s.slug}>{s.title}</Link></h3><p>{s.synopsis}</p><span className="story-status-badge">Promoted</span><Link className="text-link" href={"/story/"+s.slug}>Read story →</Link></div></article>)}</div></section>}
 {!term&&loved.length>0&&<section className="app-section"><div className="section-heading"><div><span className="eyebrow">READER FAVOURITES</span><h2>Most loved stories</h2><p>Stories readers have shown their love for.</p></div></div><div className="app-story-grid discover-grid">{loved.map(s=><article className="app-story-card" key={"loved-"+s.id}><Link href={"/story/"+s.slug} className="app-story-cover">{s.cover_image_url?<img decoding="async" src={s.cover_image_url} alt={s.title} loading="lazy"/>:"✧"}</Link><div className="app-story-info"><h3><Link href={"/story/"+s.slug}>{s.title}</Link></h3><p>{s.synopsis}</p><span className="story-author">By {s.author_display_name||s.author_username||"DSquare Stories"}</span><span className="story-status-badge">{Number(s.likes).toLocaleString()} {Number(s.likes)===1?"like":"likes"}</span><Link className="text-link" href={"/story/"+s.slug}>Read story →</Link></div></article>)}</div></section>}
 {!term&&trending.length>0&&<section className="app-section"><div className="section-heading"><div><span className="eyebrow">WHAT READERS ARE ENJOYING</span><h2>Trending this week</h2><p>Stories gaining real reader attention right now.</p></div></div><div className="app-story-grid discover-grid">{trending.map(s=><article className="app-story-card" key={"trend-"+s.id}><Link href={"/story/"+s.slug} className="app-story-cover">{s.cover_image_url?<img decoding="async" src={s.cover_image_url} alt={s.title} loading="lazy"/>:"✧"}</Link><div className="app-story-info"><h3><Link href={"/story/"+s.slug}>{s.title}</Link></h3><p>{s.synopsis}</p><span className="story-author">By {s.author_display_name||s.author_username||"DSquare Stories"}</span><span className="story-status-badge">Trending now</span><Link className="text-link" href={"/story/"+s.slug}>Read story →</Link></div></article>)}</div></section>}
 {!term&&<><NewVoices/><PopularWriters/><CommunityReadingLists/><section className="app-section"><h2>Recently published</h2>{recent.length?<div className="app-story-grid discover-grid">{recent.map(s=><article className="app-story-card" key={s.id}><Link href={"/story/"+s.slug} className="app-story-cover">{s.cover_image_url?<img decoding="async" src={s.cover_image_url} alt={s.title} loading="lazy"/>:"✧"}</Link><div className="app-story-info"><h3><Link href={"/story/"+s.slug}>{s.title}</Link></h3><p>{s.synopsis}</p><span className="story-status-badge">{s.completion_status==="completed"?"Completed":s.completion_status==="hiatus"?"On hiatus":"Ongoing"}</span><Link className="text-link" href={"/story/"+s.slug}>Read story →</Link></div></article>)}</div>:<div className="empty-state"><h3>No published stories yet</h3><p>Be among the first writers to publish on DSquare Stories.</p></div>}</section>
 <section className="app-section"><h2>From our original archive</h2><div className="app-story-grid discover-grid">{archive.map(s=><article className="app-story-card" key={s.slug}><Link href={"/story/"+s.slug} className="app-story-cover">{s.coverImageUrl?<img decoding="async" src={s.coverImageUrl} alt={s.title} loading="lazy"/>:"✧"}</Link><div className="app-story-info"><h3><Link href={"/story/"+s.slug}>{s.title}</Link></h3><p>{s.synopsis}</p><span className="story-author">By DSquare Stories · {s.chapterCount} chapters</span><Link className="text-link" href={"/story/"+s.slug}>Read story →</Link></div></article>)}</div></section></>}
 </div>;
}