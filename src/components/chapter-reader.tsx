'use client';
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {Bookmark,BookmarkCheck,Minus,Plus} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
import {ChapterEngagement} from "@/components/chapter-engagement";
import {PremiumUnlock} from "@/components/premium-unlock";
import {OfflineChapterButton} from "@/components/offline-chapter-button";
type Props={storyId:string;storyTitle:string;storySlug:string;chapterId:string;chapterNumber:number;title:string;body:string;previous:number|null;next:number|null;premium?:boolean;premiumPrice?:number};
export function ChapterReader(p:Props){
 const [font,setFont]=useState(19);
 const [readerTheme,setReaderTheme]=useState("paper");
 const [lineHeight,setLineHeight]=useState(1.8);
 const [saved,setSaved]=useState(false);
 const [userId,setUserId]=useState<string|null>(null);
 const [message,setMessage]=useState("");
 const [resumePercent,setResumePercent]=useState(0);
 const progressTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const loadedProgressKey=useRef<string|null>(null);
 const currentProgressKey=p.storyId+":"+p.chapterId;

 useEffect(()=>{
  const stored=Number(localStorage.getItem("dsquareweb-reader-font"));
  const theme=localStorage.getItem("dsquare-reader-theme");
  const spacing=Number(localStorage.getItem("dsquare-reader-line-height"));
  const timer=window.setTimeout(()=>{
   if(stored>=15&&stored<=27)setFont(stored);
   if(["paper","sepia","night"].includes(theme||""))setReaderTheme(theme||"paper");
   if([1.6,1.8,2].includes(spacing))setLineHeight(spacing);
  },0);
  return()=>window.clearTimeout(timer);
 },[]);

 useEffect(()=>{
  let active=true;
  loadedProgressKey.current=null;
  const db=createClient();
  (async()=>{
   const {data:{user},error:authError}=await db.auth.getUser();
   if(!active)return;
   if(authError||!user){setUserId(null);return;}
   const [{data:bookmark,error:bookmarkError},{data:existingProgress,error:progressError}]=await Promise.all([
    db.from("bookmarks").select("story_id").eq("user_id",user.id).eq("story_id",p.storyId).maybeSingle(),
    db.from("reading_progress").select("chapter_id,progress_percent").eq("user_id",user.id).eq("story_id",p.storyId).maybeSingle()
   ]);
   if(!active)return;
   if(bookmarkError)setMessage("Your reading library could not be loaded.");
   if(progressError){setMessage("Your saved reading position could not be loaded. Please refresh and try again.");return;}
   setSaved(!!bookmark);
   const isSameChapter=existingProgress?.chapter_id===p.chapterId;
   const savedPercent=isSameChapter?Math.max(0,Math.min(100,Number(existingProgress?.progress_percent)||0)):0;
   if(!isSameChapter){
    const {error}=await db.from("reading_progress").upsert({
     user_id:user.id,story_id:p.storyId,chapter_id:p.chapterId,progress_percent:0,updated_at:new Date().toISOString()
    },{onConflict:"user_id,story_id"});
    if(error){setMessage("Your reading position could not be started. Please try again.");return;}
   }
   if(!active)return;
   setResumePercent(savedPercent);
   // Enable progress tracking immediately; don't wait for the separate history write.
   loadedProgressKey.current=currentProgressKey;
   setUserId(user.id);
   void db.from("reading_history").upsert({
    user_id:user.id,story_id:p.storyId,chapter_id:p.chapterId,progress_percent:savedPercent,last_read_at:new Date().toISOString()
   },{onConflict:"user_id,story_id,chapter_id"});
  })().catch(()=>{if(active)setMessage("We couldn't load your reading progress. Please refresh and try again.");});
  return()=>{
   active=false;
   if(progressTimer.current){clearTimeout(progressTimer.current);progressTimer.current=null;}
  };
 },[p.storyId,p.chapterId,currentProgressKey]);

 useEffect(()=>{
  if(resumePercent<=0||p.premium||loadedProgressKey.current!==currentProgressKey)return;
  let cancelled=false;
  const restore=async()=>{
   try{await document.fonts?.ready;}catch{}
   // Wait for the reader layout to settle before calculating its scroll range.
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(cancelled||loadedProgressKey.current!==currentProgressKey)return;
    const max=Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
    if(max>0)window.scrollTo({top:max*resumePercent/100,behavior:"instant"});
   }));
  };
  void restore();
  return()=>{cancelled=true;};
 },[resumePercent,p.premium,currentProgressKey]);

 useEffect(()=>{
  if(!userId||p.premium||loadedProgressKey.current!==currentProgressKey)return;
  const db=createClient();
  const getPercent=()=>{
   const max=Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
   if(max===0)return 0;
   return Math.max(0,Math.min(100,Math.round(window.scrollY/max*10000)/100));
  };
  const persist=async()=>{
   if(loadedProgressKey.current!==currentProgressKey)return;
   if(progressTimer.current){clearTimeout(progressTimer.current);progressTimer.current=null;}
   const percent=getPercent();
   const timestamp=new Date().toISOString();
   const {error}=await db.from("reading_progress").upsert({
    user_id:userId,story_id:p.storyId,chapter_id:p.chapterId,progress_percent:percent,updated_at:timestamp
   },{onConflict:"user_id,story_id"});
   if(error){setMessage("We couldn't save your reading position. Check your connection and try again.");return;}
   const {error:historyError}=await db.from("reading_history").upsert({
    user_id:userId,story_id:p.storyId,chapter_id:p.chapterId,progress_percent:percent,last_read_at:timestamp,completed_at:percent>=95?timestamp:null
   },{onConflict:"user_id,story_id,chapter_id"});
   if(historyError)setMessage("Your reading position was saved, but your reading history could not be updated.");
  };
  const schedule=()=>{
   if(loadedProgressKey.current!==currentProgressKey)return;
   if(progressTimer.current)clearTimeout(progressTimer.current);
   progressTimer.current=setTimeout(()=>{void persist();},500);
  };
  const onVisibility=()=>{if(document.visibilityState==="hidden")void persist();};
  const onPageHide=()=>{void persist();};
  window.addEventListener("scroll",schedule,{passive:true});
  window.addEventListener("pagehide",onPageHide);
  document.addEventListener("visibilitychange",onVisibility);
  // Save an initial checkpoint after the reader is ready, then after each scroll.
  const initial=window.setTimeout(()=>{void persist();},1200);
  return()=>{
   window.removeEventListener("scroll",schedule);
   window.removeEventListener("pagehide",onPageHide);
   document.removeEventListener("visibilitychange",onVisibility);
   clearTimeout(initial);
   if(progressTimer.current)void persist();
  };
 },[userId,p.storyId,p.chapterId,p.premium,currentProgressKey]);

 async function toggleBookmark(){
  if(!userId){setMessage("Sign in to save this story to your library.");return;}
  const db=createClient();
  if(saved){
   const {error}=await db.from("bookmarks").delete().eq("user_id",userId).eq("story_id",p.storyId);
   if(!error)setSaved(false);else setMessage("Could not remove bookmark. Please try again.");
  }else{
   const {error}=await db.from("bookmarks").upsert({user_id:userId,story_id:p.storyId},{onConflict:"user_id,story_id",ignoreDuplicates:true});
   if(!error)setSaved(true);else setMessage("Could not save bookmark. Please try again.");
  }
 }
 function changeFont(next:number){setFont(next);localStorage.setItem("dsquareweb-reader-font",String(next));}
 function changeTheme(){const next=readerTheme==="paper"?"sepia":readerTheme==="sepia"?"night":"paper";setReaderTheme(next);localStorage.setItem("dsquare-reader-theme",next);}
 function changeSpacing(){const next=lineHeight===1.6?1.8:lineHeight===1.8?2:1.6;setLineHeight(next);localStorage.setItem("dsquare-reader-line-height",String(next));}
 return <article className={"reader-content app-reader-content reader-theme-"+readerTheme}>
  <div className="reader-tools">
   <button className="icon-button" onClick={()=>changeFont(Math.max(15,font-1))} aria-label="Decrease text size"><Minus size={16}/></button>
   <span>Text size{resumePercent>0?` · Resumed at ${Math.round(resumePercent)}%`:""}</span>
   <button className="icon-button" onClick={()=>changeFont(Math.min(27,font+1))} aria-label="Increase text size"><Plus size={16}/></button>
   <button className="icon-button" onClick={changeSpacing} aria-label="Change line spacing" title="Change line spacing">↕ {lineHeight.toFixed(1)}</button>
   <button className="icon-button" onClick={changeTheme} aria-label="Change reading theme" title="Change reading theme">{readerTheme==="night"?"☾":readerTheme==="sepia"?"▤":"◐"}</button>
   <OfflineChapterButton storyTitle={p.storyTitle} storySlug={p.storySlug} chapterId={p.chapterId} chapterNumber={p.chapterNumber} title={p.title} body={p.body} premium={p.premium}/>
   <button className="reader-save" onClick={toggleBookmark}>{saved?<BookmarkCheck size={17}/>:<Bookmark size={17}/>} {saved?"Saved":"Save story"}</button>
  </div>
  <span className="eyebrow">CHAPTER {p.chapterNumber}</span><h1>{p.title}</h1>
  {p.premium?<><PremiumUnlock chapterId={p.chapterId} price={p.premiumPrice||0}/><Link className="button button-outline" href={`/story/${p.storySlug}`}>Back to story</Link></>:<div className="reader-prose" style={{fontSize:font,lineHeight}}>{p.body.split(/\n\s*\n/).map((paragraph,i)=><p key={i}>{paragraph}</p>)}</div>}
  {message&&<p className="reader-message" role="status">{message} {message.includes("Sign in")&&<Link href="/login">Sign in</Link>}</p>}
  <nav className="chapter-navigation">{p.previous?<Link className="button button-outline" href={`/story/${p.storySlug}/chapter/${p.previous}`}>← Previous</Link>:<span/>}{p.next?<Link className="button button-dark" href={`/story/${p.storySlug}/chapter/${p.next}`}>Next chapter →</Link>:<Link className="button button-dark" href={`/story/${p.storySlug}`}>Finish story</Link>}</nav>
  {!p.premium&&<ChapterEngagement storySlug={p.storySlug} chapterNumber={p.chapterNumber} title={p.title}/>}
 </article>;
}
