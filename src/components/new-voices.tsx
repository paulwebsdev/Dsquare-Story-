import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
type Story={author_id:string;profiles:{username:string;display_name:string|null;avatar_url:string|null;bio:string|null}|{username:string;display_name:string|null;avatar_url:string|null;bio:string|null}[]|null};
export async function NewVoices(){
 const db=await createClient();if(!db)return null;
 const {data}=await db.from("stories").select("author_id,profiles!stories_author_id_fkey(username,display_name,avatar_url,bio)").eq("status","published").order("published_at",{ascending:false}).limit(80);
 const seen=new Set<string>();const authors:{id:string;username:string;name:string;avatar:string|null;bio:string|null}[]=[];
 for(const row of (data||[]) as unknown as Story[]){if(seen.has(row.author_id))continue;const p=Array.isArray(row.profiles)?row.profiles[0]:row.profiles;if(!p?.username)continue;seen.add(row.author_id);authors.push({id:row.author_id,username:p.username,name:p.display_name||p.username,avatar:p.avatar_url,bio:p.bio});if(authors.length===6)break;}
 if(!authors.length)return null;
 return <section className="app-section new-voices"><div className="section-heading"><div><span className="eyebrow">FRESH VOICES, NEW WORLDS</span><h2>Rising voices</h2><p>Meet writers who are sharing stories with the community.</p></div></div><div className="new-voices-grid">{authors.map(a=><Link href={"/writer/"+a.username} className="new-voice-card" key={a.id}>{a.avatar?<img src={a.avatar} alt="" loading="lazy"/>:<span className="new-voice-avatar">{a.name.slice(0,1).toUpperCase()}</span>}<span><strong>{a.name}</strong><small>@{a.username}</small>{a.bio&&<small>{a.bio}</small>}</span></Link>)}</div></section>;
}
