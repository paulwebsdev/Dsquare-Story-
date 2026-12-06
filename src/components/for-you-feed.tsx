"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {ArrowRight,BookOpen,Sparkles} from "lucide-react";
type Story={id:string;title:string;slug:string;synopsis:string|null;cover_image_url:string|null;completion_status:string|null;recommendation_reason?:string;author:{username:string;display_name:string|null;avatar_url:string|null}|null};
export function ForYouFeed(){
 const [stories,setStories]=useState<Story[]>([]);const [loading,setLoading]=useState(true);const [signedOut,setSignedOut]=useState(false);
 useEffect(()=>{let active=true;fetch("/api/recommendations").then(r=>r.json()).then(data=>{if(!active)return;setStories(data.stories||[]);setSignedOut(data.reason==="sign-in");}).catch(()=>{}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
 return <section className="app-section for-you-section"><div className="app-section-heading"><div><span className="eyebrow"><Sparkles size={13}/> PICKED AROUND YOUR READING</span><h2>For you</h2><p>Recommendations improve as you read, save, like and follow writers.</p></div><Link href="/discover">Explore all <ArrowRight size={15}/></Link></div>
 {loading?<div className="for-you-empty">Finding stories you may enjoy…</div>:stories.length?<div className="app-story-grid">{stories.map(s=><article className="app-story-card" key={s.id}><Link href={"/story/"+s.slug} className="app-story-cover">{s.cover_image_url?<img src={s.cover_image_url} alt={s.title} loading="lazy"/>:<BookOpen size={34}/>}</Link><div className="app-story-info"><h3><Link href={"/story/"+s.slug}>{s.title}</Link></h3><p>{s.synopsis||"A story selected around your reading interests."}</p><small>By {s.author?.display_name||s.author?.username||"DSquare Stories"}</small><small className="recommendation-reason">{s.recommendation_reason||"Recommended for you"}</small><Link className="text-link" href={"/story/"+s.slug}>Read story →</Link></div></article>)}</div>:<div className="for-you-empty">{signedOut?<> <Link href="/login">Sign in</Link> to get recommendations based on your reading interests.</>:<>Start reading, saving stories or following writers and your personal recommendations will appear here. <Link href="/discover">Discover stories</Link>.</>}</div>}
 </section>;
}
