"use client";

import {useEffect,useState} from "react";
import {Cloud,CloudOff,Download,Wifi} from "lucide-react";
import {saveOfflineChapter} from "@/lib/offline-storage";

type Props = {
  storyTitle:string;
  storySlug:string;
  chapterNumber:number;
  chapterTitle:string;
  chapterBody:string;
  premium?:boolean;
  upcomingNumbers:number[];
};

export function OfflineReadingAssistant(p:Props) {
  const [online,setOnline] = useState(true);
  const [preloadCount,setPreloadCount] = useState(1);
  const [status,setStatus] = useState("Preparing this chapter for offline reading…");
  const [readyCount,setReadyCount] = useState(0);

  useEffect(()=>{
    const update = ()=>setOnline(navigator.onLine);
    const timer = window.setTimeout(()=>{
      setOnline(navigator.onLine);
      const stored = Number(localStorage.getItem("dsquare-offline-preload-count"));
      if ([0,1,2].includes(stored)) setPreloadCount(stored);
    },0);
    window.addEventListener("online",update);
    window.addEventListener("offline",update);
    return ()=>{window.clearTimeout(timer);window.removeEventListener("online",update);window.removeEventListener("offline",update);};
  },[]);

  useEffect(()=>{
    let cancelled = false;
    async function prepare() {
      if (p.premium || !p.chapterBody) { setStatus("Premium chapters are not saved automatically."); return; }
      try {
        await saveOfflineChapter({
          id:"current:"+p.storySlug+":"+p.chapterNumber,
          storyTitle:p.storyTitle,
          storySlug:p.storySlug,
          chapterNumber:p.chapterNumber,
          title:p.chapterTitle,
          body:p.chapterBody,
          savedAt:new Date().toISOString()
        });
      } catch {
        if (!cancelled) setStatus("This device could not save the current chapter. Check available storage.");
        return;
      }
      if (cancelled) return;
      if (!navigator.onLine) { setStatus("Offline. This chapter is saved on this device."); return; }
      if (preloadCount===0) { setStatus("This chapter is saved. Automatic preloading is turned off."); return; }
      const targets = p.upcomingNumbers.slice(0,preloadCount);
      if (!targets.length) { setStatus("This chapter is saved. There are no more chapters to prepare."); return; }
      let ready = 0;
      for (const number of targets) {
        if (cancelled || !navigator.onLine) break;
        try {
          const response = await fetch("/api/offline/chapter?slug="+encodeURIComponent(p.storySlug)+"&number="+number,{cache:"no-store"});
          if (!response.ok) continue;
          const chapter = await response.json();
          if (!chapter?.body || !chapter?.id) continue;
          await saveOfflineChapter({...chapter,savedAt:new Date().toISOString()});
          ready += 1;
        } catch { break; }
      }
      if (!cancelled) {
        setReadyCount(ready);
        setStatus(ready ? ready+" upcoming chapter"+(ready===1?" is":"s are")+" ready offline." : "This chapter is saved. The next chapter could not be prepared yet.");
      }
    }
    void prepare();
    return ()=>{cancelled=true;};
  },[p.storyTitle,p.storySlug,p.chapterNumber,p.chapterTitle,p.chapterBody,p.premium,p.upcomingNumbers,preloadCount]);

  function changePreload(value:number) {
    setPreloadCount(value);
    localStorage.setItem("dsquare-offline-preload-count",String(value));
  }

  return <section className="offline-reading-assistant" aria-label="Offline reading">
    <div className="offline-reading-status">
      {online?<Wifi size={16}/>:<CloudOff size={16}/>}
      <div><strong>{online?"Connection available":"You're offline"}</strong><small>{status}</small></div>
    </div>
    <label><Download size={15}/> Prepare ahead
      <select aria-label="Automatically prepare chapters" value={preloadCount} onChange={e=>changePreload(Number(e.target.value))}>
        <option value={0}>Off</option><option value={1}>Next chapter</option><option value={2}>Next 2 chapters</option>
      </select>
    </label>
    {readyCount>0&&<span className="offline-ready-badge"><Cloud size={14}/> {readyCount} ready</span>}
  </section>;
}
