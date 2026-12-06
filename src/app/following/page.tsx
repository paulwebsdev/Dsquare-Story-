import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export const metadata={title:"Following"};
type Story={id:string;title:string;slug:string;synopsis:string|null;cover_image_url:string|null;published_at:string|null;profiles:{username:string;display_name:string|null}|{username:string;display_name:string|null}[]|null};
export default async function FollowingPage(){
 const db=await createClient();if(!db)redirect("/login");
 const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");
 const {data:follows}=await db.from("follows").select("following_id").eq("follower_id",user.id).limit(500);
 const ids=(follows||[]).map(row=>row.following_id);
 const {data:stories}=ids.length?await db.from("stories").select("id,title,slug,synopsis,cover_image_url,published_at,profiles!stories_author_id_fkey(username,display_name)").eq("status","published").in("author_id",ids).order("published_at",{ascending:false}).limit(60):{data:[] as Story[]};
 const rows=(stories||[]) as unknown as Story[];
 return <div className="app-page following-page"><section className="library-welcome"><span className="eyebrow">YOUR READING COMMUNITY</span><h1>Following</h1><p>New stories from the writers you follow.</p></section>{rows.length?<section className="app-section"><div className="app-story-grid">{rows.map(s=>{const p=Array.isArray(s.profiles)?s.profiles[0]:s.profiles;return <article className="app-story-card" key={s.id}><Link href={"/story/"+s.slug} className="app-story-cover">{s.cover_image_url?<img src={s.cover_image_url} alt={s.title} loading="lazy"/>:"✧"}</Link><div className="app-story-info"><h3><Link href={"/story/"+s.slug}>{s.title}</Link></h3><p>{s.synopsis||"A new story from a writer you follow."}</p><small>By {p?.display_name||p?.username||"DSquare Stories"}</small><Link className="text-link" href={"/story/"+s.slug}>Read story →</Link></div></article>;})}</div></section>:<div className="empty-state"><h3>Your following feed is quiet</h3><p>Discover writers and follow the ones whose stories you enjoy. Their new publications will appear here.</p><Link className="button button-dark" href="/discover">Discover writers</Link></div>}</div>;
}
