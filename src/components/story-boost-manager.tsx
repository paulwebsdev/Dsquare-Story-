"use client";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";
type Boost={id:string;package_code:string;duration_days:number;cost_coins:number;status:string;starts_at:string;ends_at:string;created_at:string};
const packages=[{code:"starter",name:"Starter Boost",days:1,cost:50,description:"A one-day visibility boost."},{code:"standard",name:"Standard Boost",days:3,cost:120,description:"Keep your story promoted for three days."},{code:"popular",name:"Popular Boost",days:7,cost:250,description:"A full week of extra discovery."},{code:"premium",name:"Premium Boost",days:14,cost:450,description:"Two weeks of promoted visibility."}];
export function StoryBoostManager({storyId,published}:{storyId:string;published:boolean}){
 const [db]=useState(()=>createClient());const [rows,setRows]=useState<Boost[]>([]);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");
 async function load(){const {data,error}=await db.from("story_boosts").select("id,package_code,duration_days,cost_coins,status,starts_at,ends_at,created_at").eq("story_id",storyId).order("created_at",{ascending:false}).limit(20);if(error){setNotice(error.message);return;}setRows((data||[]) as Boost[]);}
 useEffect(()=>{const t=window.setTimeout(()=>void load(),0);return()=>window.clearTimeout(t);},[storyId]);
 async function boost(code:string){setBusy(true);setNotice("");const {error}=await db.rpc("boost_own_story",{p_story_id:storyId,p_package:code});if(error)setNotice(error.message);else{setNotice("Your story boost is active.");await load();}setBusy(false);}
 return <section className="panel story-boost-manager"><span className="eyebrow">PROMOTE YOUR STORY</span><h3>Boost story with D-Coins</h3><p>Promoted stories receive additional placement and display a Promoted label. Boosts are paid from your D-Coin wallet; they do not guarantee views, likes or earnings.</p>
 {!published?<p className="muted">Publish this story before you can boost it.</p>:<div className="boost-package-grid">{packages.map(p=><article className="boost-package" key={p.code}><strong>{p.name}</strong><span>{p.days} {p.days===1?"day":"days"}</span><p>{p.description}</p><b>{p.cost.toLocaleString()} D-Coins</b><button className="button button-dark" disabled={busy} onClick={()=>void boost(p.code)}>{busy?"Processing…":"Choose boost"}</button></article>)}</div>}
 <p className="muted">Boosting is available for published stories. The selected package cost is deducted immediately from your D-Coin wallet.</p>
 {notice&&<p className="reader-message" role="status">{notice}</p>}
 <div className="boost-history"><h4>My promotions</h4>{rows.length?rows.map(r=><article key={r.id}><div><strong>{packages.find(p=>p.code===r.package_code)?.name||r.package_code}</strong><small>{r.cost_coins} D-Coins · {r.duration_days} days · {new Date(r.created_at).toLocaleDateString()}</small></div><span>{r.status==="active"&&new Date(r.ends_at)>new Date()?"Active":r.status==="active"?"Ended":r.status}</span></article>):<p className="muted">Your story promotions will appear here.</p>}</div>
 </section>;
}
