"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {Trash2,BookOpen,Download} from "lucide-react";
import {deleteOfflineChapter,getOfflineChapters,SavedOfflineChapter} from "@/lib/offline-storage";

export function OfflineLibrary(){
 const [items,setItems]=useState<SavedOfflineChapter[]>([]);
 const [ready,setReady]=useState(false);
 const [selected,setSelected]=useState<SavedOfflineChapter|null>(null);
 async function load(){try{setItems(await getOfflineChapters());}catch{setItems([]);}setReady(true);}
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
     <div className="offline-library-intro"><Download size={28}/><div><h2>Your offline chapters</h2><p>Saved chapters stay on this device and do not use Supabase storage.</p></div></div>
     {!ready ? <p>Loading downloads…</p> : items.length ? (
      <div className="offline-chapter-list">
       {items.map(item=><article className="offline-chapter-card" key={item.id}>
        <div><span className="eyebrow">CHAPTER {item.chapterNumber}</span><h3>{item.title}</h3><p>{item.storyTitle}</p><small>Saved {new Date(item.savedAt).toLocaleDateString()}</small></div>
        <div className="offline-card-actions"><button className="button button-dark" onClick={()=>setSelected(item)}>Read offline</button><button className="button button-outline" onClick={()=>void remove(item.id)} aria-label={"Delete "+item.title}><Trash2 size={16}/></button></div>
       </article>)}
      </div>
     ) : (
      <div className="empty-state"><BookOpen size={28}/><h3>No chapters saved yet</h3><p>Open a free chapter while online and tap Save offline.</p><Link href="/discover" className="button button-dark">Find stories</Link></div>
     )}
    </>
   )}
  </div>
 );
}
