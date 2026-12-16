"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {ArrowLeft,Cloud,CloudOff,Save} from "lucide-react";
import {getOfflineDrafts,saveOfflineDraft} from "@/lib/offline-storage";
import type {SavedOfflineDraft} from "@/lib/offline-storage";
export function OfflineWriter({draftId}:{draftId?:string}){
 const [drafts,setDrafts]=useState<SavedOfflineDraft[]>([]);
 const [active,setActive]=useState<SavedOfflineDraft|null>(null);
 const [title,setTitle]=useState("");const [body,setBody]=useState("");const [status,setStatus]=useState("Loading your local drafts…");const [online,setOnline]=useState(true);
 useEffect(()=>{const update=()=>setOnline(navigator.onLine);update();window.addEventListener("online",update);window.addEventListener("offline",update);return()=>{window.removeEventListener("online",update);window.removeEventListener("offline",update);};},[]);
 useEffect(()=>{let alive=true;getOfflineDrafts().then(rows=>{if(!alive)return;setDrafts(rows);const selectedId=draftId||new URLSearchParams(window.location.search).get("draftId")||undefined;const selected=rows.find(row=>row.id===selectedId)||rows[0]||null;setActive(selected);setTitle(selected?.title||"");setBody(selected?.body||"");setStatus(selected?"This draft is stored on this device.":"No local drafts found.");}).catch(()=>setStatus("Could not open local drafts on this device."));return()=>{alive=false;};},[draftId]);
 useEffect(()=>{if(!active)return;const timer=window.setTimeout(()=>{setStatus("Saving on this device…");void saveOfflineDraft({...active,title,body,updatedAt:new Date().toISOString()}).then(()=>{setStatus("Saved on this device.");setDrafts(rows=>rows.map(row=>row.id===active.id?{...row,title,body,updatedAt:new Date().toISOString()}:row));}).catch(()=>setStatus("Could not save. Check device storage."));},450);return()=>window.clearTimeout(timer);},[active,title,body]);
 if(!active)return <div className="container app-page"><a href="/offline" className="button button-outline"><ArrowLeft size={16}/> Offline Library</a><div className="empty-state"><CloudOff size={28}/><h1>Local drafts unavailable</h1><p>{status}</p><Link className="button button-dark" href="/offline">Back to Offline Library</Link></div></div>;
 return <div className="container app-page offline-writer-page"><div className="writer-editor-head"><div><span className="eyebrow">PRIVATE · THIS DEVICE ONLY</span><h1>Offline writing desk</h1><p className="muted">Your changes are saved locally. Public publishing and cloud saving need an internet connection.</p></div><Link href="/offline" className="button button-outline"><ArrowLeft size={16}/> Offline Library</Link></div>
  <div className="offline-storage-summary">{online?<Cloud size={16}/>:<CloudOff size={16}/>}<span>{status}</span></div>
  {drafts.length>1&&<label className="stack-form">Choose a local draft<select value={active.id} onChange={e=>{const next=drafts.find(row=>row.id===e.target.value);if(next){setActive(next);setTitle(next.title);setBody(next.body);}}}>{drafts.map(row=><option key={row.id} value={row.id}>{row.title||"Untitled chapter"} · {row.storyId.slice(0,8)}</option>)}</select></label>}
  <section className="panel stack-form"><label>Chapter title<input value={title} maxLength={160} onChange={e=>setTitle(e.target.value)} placeholder="Chapter title"/></label><label>Chapter text<textarea value={body} onChange={e=>setBody(e.target.value)} rows={22} placeholder="Continue your story here…" /></label><p className="muted">{body.trim().split(/\s+/).filter(Boolean).length.toLocaleString()} words · Local draft only</p><div className="writer-actions"><span role="status">{status}</span>{online?<Link className="button button-dark" href={"/write/"+active.storyId}><Save size={16}/> Open Writer Studio to sync</Link>:<button className="button button-dark" type="button" disabled><Save size={16}/> Connect to sync</button>}</div></section>
 </div>;
}
