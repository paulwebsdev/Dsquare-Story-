import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
type Profile={username:string;display_name:string|null};
type Story={id:string;title:string;slug:string;synopsis:string|null;cover_image_url:string|null;profiles:Profile|Profile[]|null};
export async function SimilarStories({storyId,categoryId}:{storyId:string;categoryId:string|null}){
 const db=await createClient();if(!db)return null;
 const {data:sourceTags}=await db.from("story_tags").select("tag_id").eq("story_id",storyId);
 const tagIds=(sourceTags||[]).map(row=>row.tag_id);
 const relatedIds=new Set<string>();
 if(tagIds.length){const {data:links}=await db.from("story_tags").select("story_id,tag_id").in("tag_id",tagIds).neq("story_id",storyId);for(const row of links||[])relatedIds.add(row.story_id);}
 let related:Story[]=[];
 if(relatedIds.size){const {data}=await db.from("stories").select("id,title,slug,synopsis,cover_image_url,profiles!stories_author_id_fkey(username,display_name)").in("id",[...relatedIds].slice(0,100)).eq("status","published").order("published_at",{ascending:false}).limit(8);related=(data||[]) as unknown as Story[];}
 const selected=new Map(related.map(row=>[row.id,row]));
 if(selected.size<4&&categoryId){const {data}=await db.from("stories").select("id,title,slug,synopsis,cover_image_url,profiles!stories_author_id_fkey(username,display_name)").eq("status","published").eq("category_id",categoryId).neq("id",storyId).order("published_at",{ascending:false}).limit(12);for(const row of (data||[]) as unknown as Story[])if(!selected.has(row.id))selected.set(row.id,row);}
 const stories=[...selected.values()].slice(0,4);if(!stories.length)return null;
 return <section className="app-section similar-stories"><div className="app-section-heading"><div><span className="eyebrow">MORE WORLDS TO EXPLORE</span><h2>Similar stories</h2><p>Matched by shared story tags and genre.</p></div><Link href="/discover">Discover more →</Link></div><div className="app-story-grid">{stories.map(s=>{const p=Array.isArray(s.profiles)?s.profiles[0]:s.profiles;return <article className="app-story-card" key={s.id}><Link href={"/story/"+s.slug} className="app-story-cover">{s.cover_image_url?<img src={s.cover_image_url} alt={s.title} loading="lazy"/>:"✧"}</Link><div className="app-story-info"><h3><Link href={"/story/"+s.slug}>{s.title}</Link></h3><p>{s.synopsis||"Discover another story from the community."}</p><small>By {p?.display_name||p?.username||"DSquare Stories"}</small></div></article>;})}</div></section>;
}
