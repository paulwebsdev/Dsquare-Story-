"use client";
import {useEffect,useState} from "react";
type Profile={id:string;username:string|null;display_name:string|null;bio?:string|null;avatar_url?:string|null;is_writer?:boolean;is_active?:boolean;created_at?:string};
export function EditorialFollowsManager(){
 const [authors,setAuthors]=useState<Profile[]>([]);const [authorId,setAuthorId]=useState("");const [following,setFollowing]=useState<Profile[]>([]);const [results,setResults]=useState<Profile[]>([]);const [query,setQuery]=useState("");const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 async function load(q=query){
  const params=new URLSearchParams();if(authorId)params.set("author_id",authorId);if(q.trim().length>=2)params.set("q",q.trim());
  const r=await fetch("/api/admin/editorial-follows?"+params.toString(),{cache:"no-store"});const j=await r.json();
  if(!r.ok){setMessage(j.error||"Could not load follow manager.");return;}
  setAuthors(j.authors||[]);setFollowing(j.following||[]);setResults(j.search||[]);
  if(!authorId&&j.authors?.length)setAuthorId(j.authors[0].id);
 }
 useEffect(()=>{const timer=window.setTimeout(()=>{void load("");},0);return()=>window.clearTimeout(timer);},[]);
 useEffect(()=>{if(!authorId)return;const timer=window.setTimeout(()=>{void load("");},0);return()=>window.clearTimeout(timer);},[authorId]);
 async function search(e:React.FormEvent){e.preventDefault();await load(query);}
 async function toggle(target:Profile,action:"follow"|"unfollow"){
  if(!authorId)return;setBusy(true);setMessage("");
  try{const r=await fetch("/api/admin/editorial-follows",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({author_id:authorId,target_id:target.id,action})});const j=await r.json();if(!r.ok)throw new Error(j.error||"Could not update follow.");setMessage(action==="follow"?"Editorial account is now following this member.":"Editorial account unfollowed this member.");await load(query);}catch(e){setMessage(e instanceof Error?e.message:"Something went wrong.");}finally{setBusy(false);}
 }
 const followed=new Set(following.map(p=>p.id));const selected=authors.find(a=>a.id===authorId);
 return <section className="panel"><div className="writer-editor-head"><div><span className="eyebrow">COMMUNITY MANAGEMENT</span><h2>Manage editorial follows</h2><p className="muted">Choose one of the five editorial authors, find a DSquare member, and follow or unfollow them. These are real follow records attached to the selected profile.</p></div><strong>{following.length} following</strong></div>
 {message&&<p role="status">{message}</p>}
 <div className="stack-form"><label>Editorial account<select value={authorId} onChange={e=>setAuthorId(e.target.value)}><option value="">Choose an author</option>{authors.map(a=><option key={a.id} value={a.id}>{a.display_name||a.username||"Editorial author"} (@{a.username})</option>)}</select></label></div>
 {selected&&<><form className="stack-form" onSubmit={search}><label>Find a member<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by name or username"/></label><button className="button button-dark" disabled={busy||query.trim().length<2}>Search members</button></form>
 {results.length>0&&<><h3>Search results</h3><div className="writer-stories">{results.map(p=><article className="writer-story" key={p.id}><strong>{p.display_name||p.username}</strong><span>@{p.username} · {p.is_writer?"Writer":"Reader"}</span><button className={followed.has(p.id)?"button button-outline":"button button-dark"} disabled={busy} onClick={()=>void toggle(p,followed.has(p.id)?"unfollow":"follow")}>{followed.has(p.id)?"Following · Unfollow":"Follow"}</button></article>)}</div></>}
 <hr/><h3>{selected.display_name||selected.username} is following</h3>{following.length?<div className="writer-stories">{following.map(p=><article className="writer-story" key={p.id}><strong>{p.display_name||p.username}</strong><span>@{p.username} · {p.is_writer?"Writer":"Reader"}</span><button className="button button-outline" disabled={busy} onClick={()=>void toggle(p,"unfollow")}>Unfollow</button></article>)}</div>:<p className="muted">This editorial account is not following anyone yet.</p>}</>}
 </section>;
}