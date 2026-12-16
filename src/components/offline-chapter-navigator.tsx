"use client";

import {useCallback,useEffect,useState} from "react";
import {ArrowLeft,ChevronLeft,ChevronRight,CloudOff} from "lucide-react";
import {getOfflineChapters,SavedOfflineChapter} from "@/lib/offline-storage";

export function OfflineChapterNavigator({storySlug,storyTitle}:{storySlug:string;storyTitle:string}) {
  const [chapter,setChapter]=useState<SavedOfflineChapter|null>(null);
  const [notice,setNotice]=useState("");
  const openCached=useCallback(async(number:number,push=true)=>{
    const rows=await getOfflineChapters();
    const match=rows.find(row=>row.storySlug===storySlug&&row.chapterNumber===number);
    if(!match){setNotice("That chapter is not saved on this device yet. Connect to the internet and try again.");return;}
    if(push)window.history.pushState({dsquareOfflineChapter:true},"","/story/"+encodeURIComponent(storySlug)+"/chapter/"+number);
    setChapter(match);
    setNotice("");
    window.scrollTo({top:0,behavior:"instant"});
  },[storySlug]);

  useEffect(()=>{
    const onClick=(event:MouseEvent)=>{
      const connection=(navigator as Navigator & {connection?:{effectiveType?:string;saveData?:boolean}}).connection;\n      const weakConnection=!!connection?.saveData||["slow-2g","2g","3g"].includes(connection?.effectiveType||"");\n      if((navigator.onLine&&!weakConnection)||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      const target=event.target as HTMLElement|null;
      const anchor=target?.closest("a[href]") as HTMLAnchorElement|null;
      if(!anchor)return;
      const url=new URL(anchor.href,window.location.origin);
      if(url.origin!==window.location.origin)return;
      const prefix="/story/"+storySlug+"/chapter/";
      if(!url.pathname.startsWith(prefix))return;
      const numberText=url.pathname.slice(prefix.length);
      if(!/^\d+$/.test(numberText))return;
      event.preventDefault();
      event.stopPropagation();
      void openCached(Number(numberText));
    };
    const onPop=async()=>{
      if(!window.history.state?.dsquareOfflineChapter){setChapter(null);setNotice("");return;}
      const prefix="/story/"+storySlug+"/chapter/";
      const numberText=window.location.pathname.startsWith(prefix)?window.location.pathname.slice(prefix.length):"";
      if(/^\d+$/.test(numberText))await openCached(Number(numberText),false);
    };
    document.addEventListener("click",onClick,true);
    window.addEventListener("popstate",onPop);
    return()=>{document.removeEventListener("click",onClick,true);window.removeEventListener("popstate",onPop);};
  },[openCached,storySlug]);

  const close=()=>window.history.back();
  const move=(number:number)=>void openCached(number);
  if(!chapter)return notice?<div className="offline-reader-notice" role="status" style={{position:"fixed",zIndex:120,left:16,right:16,bottom:96,margin:"0 auto",maxWidth:520,padding:14,borderRadius:12,background:"var(--surface)",border:"1px solid var(--line)",boxShadow:"0 8px 30px #0002",display:"flex",gap:10,alignItems:"center"}}><CloudOff size={16}/><span>{notice}</span></div>:null;

  return <div className="offline-chapter-overlay" role="dialog" aria-modal="true" aria-label="Offline chapter" style={{position:"fixed",inset:0,zIndex:200,overflowY:"auto",background:"var(--surface)",color:"var(--ink)",padding:"max(16px,env(safe-area-inset-top)) 16px calc(28px + env(safe-area-inset-bottom))"}}>
    <header style={{maxWidth:820,margin:"0 auto 18px",display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}><button type="button" className="button button-outline" onClick={close}><ArrowLeft size={16}/> Back to reader</button><span><CloudOff size={15}/> Offline copy</span></header>
    <article className="reader-content">
      <span className="eyebrow">{storyTitle} · CHAPTER {chapter.chapterNumber}</span>
      <h1>{chapter.title}</h1>
      <div className="reader-prose">{chapter.body.split(/\n\s*\n/).map((paragraph,index)=><p key={index}>{paragraph}</p>)}</div>
      <p className="muted">Saved on this device · {new Date(chapter.savedAt).toLocaleDateString()}</p>
      <nav className="chapter-navigation">
        <button type="button" className="button button-outline" onClick={()=>move(chapter.chapterNumber-1)} disabled={chapter.chapterNumber<=1}><ChevronLeft size={16}/> Previous</button>
        <button type="button" className="button button-dark" onClick={()=>move(chapter.chapterNumber+1)}><ChevronRight size={16}/> Next chapter</button>
      </nav>
    </article>
  </div>;
}
