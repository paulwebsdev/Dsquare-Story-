import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
type Story={id:string;title:string;slug:string;synopsis:string|null;cover_image_url:string|null;profiles:{username:string;display_name:string|null}|{username:string;display_name:string|null}[]|null};
export async function SimilarStories({storyId,categoryId}:{storyId:string;categoryId:string|null}){
 const db=await createClient();if(!db)return null;
 let query=db.from("stories").select("id,title,slug,synopsis,cover_image_url,profiles!stories_author_id_fkey(username,display_name)").eq("status","published").neq("id",storyId).order("published_at",{ascending:false}).limit(4);
 if(categoryId)query=query.eq("category_id",categoryId);
 const {data}=await query;const stories=(data||[]) as unknown as Story[];if(!stories.length)return null;
 return <section className="app-section similar-stories"><div className="app-section-heading"><div><span className="eyebrow">MORE WORLDS TO EXPLORE</span><h2>Similar stories</h2></div><Link href="/discover">Discover more →</Link></div><div className="app-story-grid">{stories.map(s=>{const p=Array.isArray(s.profiles)?s.profiles[0]:s.profiles;return <article className="app-story-card" key={s.id}><Link href={"/story/"+s.slug} className="app-story-cover">{s.cover_image_url?<img src={s.cover_image_url} alt={s.title} loading="lazy"/>:"✧"}</Link><div className="app-story-info"><h3><Link href={"/story/"+s.slug}>{s.title}</Link></h3><p>{s.synopsis||"Discover another story from the community."}</p><small>By {p?.display_name||p?.username||"DSquare Stories"}</small></div></article>;})}</div></section>;
}
