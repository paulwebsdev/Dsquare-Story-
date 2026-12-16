"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {Trash2,BookOpen,Download,FileText,HardDrive} from "lucide-react";
import {deleteOfflineChapter,getOfflineChapters,getOfflineDrafts,getOfflineStorageEstimate,SavedOfflineChapter,SavedOfflineDraft} from "@/lib/offline-storage";

function formatBytes(value:number){if(value<1024)return value+" B";if(value<1024*1024)return (value/1024).toFixed(1)+" KB";return (value/1024/1024).toFixed(1)+" MB";}
export function OfflineLibrary(){
 const [items,setItems]=useState<SavedOfflineChapter[]>([]);
 const [drafts,setDrafts]=useState<SavedOfflineDraft[]>([]);
 const [storage,setStorage]=useState<{usage:number|null;quota:number|null}>({usage:null,quota:null});
 const [ready,setReady]=useState(false);
 const [selected,setSelected]=useState<SavedOfflineChapter|null>(null);
 async function load(){try{const [chapters,localDrafts,estimate]=await Promise.all([getOfflineChapters(),getOfflineDrafts(),getOfflineStorageEstimate()]);setItems(chapters);setDrafts(localDrafts);setStorage(estimate);}catch{setItems([]);setDrafts([]);}setReady(true);}
 useEffect(()=>{const timer=window.setTimeout(()=>{void load();},0);return()=>window.clearTimeout(timer);},[]);
 async function remove(id:string){await deleteOfflineChapter(id);await load();}
 return (
  <div className="offline-library">
   {selected ? (
    <div className="offline-selected">
     <button className="button button-outline" onClick={()=>setSelected(null)}>← Back to downloads</button>
     <article className="reader-content">
      <span className="eyebrow">{selected.storyTitle} · CHAPTER {selected.chapterNumber}</span>
      <h1>{selected.title}</h1>
      <div className="reader-prose">{selected.body.split(/\n\s*\n/).map((paragraph,index)=><p key={index}>{paragraph}</p>)}</div>
      <small className="muted">Saved {new Date(selected.savedAt).toLocaleString()}</small>
     </article>
    </div>
   ) : (
    <>
     <div className="offline-library-intro"><Download size={28}/><div><h2>Your offline chapters</h2><p>Saved chapters stay on this device and do not use DSquare cloud storage.</p></div></div>
     <div className="offline-storage-summary"><HardDrive size={17}/><span>Device storage used: {storage.usage===null?"Not available":formatBytes(storage.usage)}{storage.quota!==null?" of "+formatBytes(storage.quota):""}</span></div>
     {!ready ? <p>Loading offline content…</p> : <>
      {items.length ? <div className="offline-chapter-list">{items.map(item=><article className="offline-chapter-card" key={item.id}>
       <div><span className="eyebrow">CHAPTER {item.chapterNumber}</span><h3>{item.title}</h3><p>{item.storyTitle}</p><small>Saved {new Date(item.savedAt).toLocaleDateString()}</small></div>
       <div className="offline-card-actions"><button className="button button-dark" onClick={()=>setSelected(item)}>Read offline</button><button className="button button-outline" onClick={()=>void remove(item.id)} aria-label={"Delete "+item.title}><Trash2 size={16}/></button></div>
      </article>)}</div> : <div className="empty-state"><BookOpen size={28}/><h3>No chapters saved yet</h3><p>Open a free chapter while online and tap Save offline.</p><Link href="/discover" className="button button-dark">Find stories</Link></div>}
      <section className="offline-local-drafts"><div className="offline-library-intro"><FileText size={23}/><div><h2>Writing drafts on this device</h2><p>Local backups are kept here until you save them to your DSquare account.</p></div></div>
       {drafts.length?<div className="offline-chapter-list">{drafts.map((draft:SavedOfflineDraft)=><article className="offline-chapter-card" key={draft.id}><div><span className="eyebrow">LOCAL DRAFT</span><h3>{draft.title||"Untitled chapter"}</h3><p>{draft.body.trim().split(/\s+/).filter(Boolean).length.toLocaleString()} words · Updated {new Date(draft.updatedAt).toLocaleString()}</p></div><Link className="button button-dark" href={"/write/"+draft.storyId}>Continue writing</Link></article>)}</div>:<p className="muted">No local writing backups found on this device.</p>}
      </section>
     </>}
    </>
   )}
  </div>
 );
}
