import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
type Row={author_id:string;profiles:{username:string;display_name:string|null;avatar_url:string|null}|{username:string;display_name:string|null;avatar_url:string|null}[]|null};
export async function PopularWriters(){
 const db=await createClient();if(!db)return null;
 const {data}=await db.from("stories").select("author_id,profiles!stories_author_id_fkey(username,display_name,avatar_url)").eq("status","published").order("published_at",{ascending:false}).limit(120);
 const authors=new Map<string,{id:string;username:string;name:string;avatar:string|null}>();
 for(const row of (data||[]) as unknown as Row[]){const p=Array.isArray(row.profiles)?row.profiles[0]:row.profiles;if(p?.username&&!authors.has(row.author_id))authors.set(row.author_id,{id:row.author_id,username:p.username,name:p.display_name||p.username,avatar:p.avatar_url});}
 const ids=[...authors.keys()];if(!ids.length)return null;
 const {data:follows}=await db.from("follows").select("following_id").in("following_id",ids);
 const counts=new Map<string,number>();for(const f of follows||[])counts.set(f.following_id,(counts.get(f.following_id)||0)+1);
 const ranked=[...authors.values()].map(a=>({...a,followers:counts.get(a.id)||0})).sort((a,b)=>b.followers-a.followers).slice(0,6);
 return <section className="app-section popular-writers"><div className="section-heading"><div><span className="eyebrow">COMMUNITY FAVOURITES</span><h2>Popular writers</h2><p>Discover writers readers are choosing to follow.</p></div></div><div className="new-voices-grid">{ranked.map(a=><Link href={"/writer/"+a.username} className="new-voice-card" key={a.id}>{a.avatar?<img src={a.avatar} alt="" loading="lazy"/>:<span className="new-voice-avatar">{a.name.slice(0,1).toUpperCase()}</span>}<span><strong>{a.name}</strong><small>@{a.username}</small><small>{a.followers.toLocaleString()} followers</small></span></Link>)}</div></section>;
}
