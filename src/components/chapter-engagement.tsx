"use client";
import {useCallback,useEffect,useMemo,useState,type FormEvent,type ReactNode} from "react";
import Link from "next/link";
import {Heart,MessageCircle,Send} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
import {StoryShare} from "@/components/story-share";
import {enqueueOfflineAction,syncOfflineActions} from "@/lib/offline-action-queue";
import {showToast} from "@/components/toast-notifications";

type CommentRow={id:string;user_id:string;body:string;created_at:string;parent_id:string|null};
type ProfileRow={id:string;display_name:string|null;username:string|null;avatar_url:string|null};
export function ChapterEngagement({storySlug,chapterNumber,title}:{storySlug:string;chapterNumber:number;title:string}){
 const [userId,setUserId]=useState<string|null>(null);
 const [liked,setLiked]=useState(false);const [likes,setLikes]=useState(0);
 const [comments,setComments]=useState<CommentRow[]>([]);const [profiles,setProfiles]=useState<Record<string,ProfileRow>>({});
 const [body,setBody]=useState("");const [replyTo,setReplyTo]=useState<CommentRow|null>(null);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");
 const db=useMemo(()=>createClient(),[]);
 const load=useCallback(async()=>{
  const [{count},{data:{session}},{data:rows}]=await Promise.all([
   db.from("chapter_likes").select("id",{count:"exact",head:true}).eq("story_slug",storySlug).eq("chapter_number",chapterNumber),
   db.auth.getSession(),
   db.from("chapter_comments").select("id,user_id,body,created_at,parent_id").eq("story_slug",storySlug).eq("chapter_number",chapterNumber).eq("status","visible").order("created_at",{ascending:true})
  ]);
  const user=session?.user||null;setLikes(count||0);setUserId(user?.id||null);setComments((rows||[]) as CommentRow[]);
  if(user){const {data:mine}=await db.from("chapter_likes").select("id").eq("story_slug",storySlug).eq("chapter_number",chapterNumber).eq("user_id",user.id).maybeSingle();setLiked(!!mine);}
  const ids=[...new Set((rows||[]).map(row=>row.user_id))];
  if(ids.length){const {data:people}=await db.from("profiles").select("id,display_name,username,avatar_url").in("id",ids);setProfiles(Object.fromEntries(((people||[]) as ProfileRow[]).map(person=>[person.id,person])));}
 },[db,storySlug,chapterNumber]);
 useEffect(()=>{let channel:ReturnType<typeof db.channel>|null=null;let active=true;const timer=window.setTimeout(()=>{void load().then(()=>{if(!active)return;channel=db.channel("chapter-engagement-"+storySlug+"-"+chapterNumber).on("postgres_changes",{event:"*",schema:"public",table:"chapter_likes",filter:"story_slug=eq."+storySlug},()=>{void load();}).on("postgres_changes",{event:"*",schema:"public",table:"chapter_comments",filter:"story_slug=eq."+storySlug},()=>{void load();}).subscribe();});},0);return()=>{active=false;window.clearTimeout(timer);if(channel)void db.removeChannel(channel);};},[db,load,storySlug,chapterNumber]);
 async function toggleLike(){
  if(!userId){setNotice("Sign in to like this chapter.");showToast("Sign in to like this chapter.","warning");return;}
  setBusy(true);setNotice("");const desired=!liked;
  try{await enqueueOfflineAction({userId,kind:"chapter_like",desired,payload:{story_slug:storySlug,chapter_number:chapterNumber,user_id:userId}});setLiked(desired);setLikes(n=>Math.max(0,n+(desired?1:-1)));showToast(desired?"Chapter liked.":"Chapter like removed.","success");
   if(navigator.onLine){window.dispatchEvent(new Event("dsquare-sync-start"));const result=await syncOfflineActions(db,userId);window.dispatchEvent(new Event("dsquare-sync-finished"));if(result.pending)setNotice("Your like is saved and will sync when the connection is stable.");}
   else {setNotice("Like saved on this device. It will sync when you reconnect.");showToast("Like saved on this device. It will sync when you reconnect.","info");}
  }catch{setNotice("Could not save your like on this device.");showToast("Could not save your like. Please try again.","error");}finally{setBusy(false);}
 }
 async function postComment(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!userId){setNotice("Sign in to comment on this chapter.");showToast("Sign in to comment on this chapter.","warning");return;}if(!body.trim())return;
  setBusy(true);setNotice("");const commentId=crypto.randomUUID();
  try{await enqueueOfflineAction({userId,kind:"chapter_comment",payload:{id:commentId,story_slug:storySlug,chapter_number:chapterNumber,user_id:userId,body:body.trim(),parent_id:replyTo?.id||null,status:"visible"}});setBody("");setReplyTo(null);setNotice(navigator.onLine?"Comment saved. Syncing now…":"Comment saved on this device. It will post when you reconnect.");showToast(navigator.onLine?"Comment submitted.":"Comment saved on this device; it will post when you reconnect.", "success");
   if(navigator.onLine){window.dispatchEvent(new Event("dsquare-sync-start"));const result=await syncOfflineActions(db,userId);window.dispatchEvent(new Event("dsquare-sync-finished"));if(result.pending)setNotice("Comment is queued and will retry when the connection is stable.");else await load();}
  }catch{setNotice("Could not save your comment on this device.");showToast("Could not post your comment. Please try again.","error");}finally{setBusy(false);}
 }
 return <section className="chapter-engagement" aria-label="Chapter discussion">
  <div className="chapter-engagement-actions"><button type="button" onClick={()=>void toggleLike()} disabled={busy} aria-pressed={liked} className={liked?"chapter-like is-liked":"chapter-like"}><Heart size={18} fill={liked?"currentColor":"none"}/><span>{liked?"Liked":"Like"} · {likes}</span></button><a href="#chapter-comments"><MessageCircle size={18}/> Comment · {comments.length}</a></div>
  <StoryShare title={title}/>
  <div id="chapter-comments" className="chapter-comments"><div className="app-section-heading"><div><span className="eyebrow">CHAPTER {chapterNumber}</span><h2>Comments ({comments.length})</h2></div></div>
   {userId?<form className="chapter-comment-form" onSubmit={postComment}>{replyTo&&<p className="replying-to">Replying to a reader <button type="button" className="text-link" onClick={()=>setReplyTo(null)}>Cancel</button></p>}<textarea value={body} onChange={e=>setBody(e.target.value)} maxLength={3000} rows={3} placeholder={replyTo?"Write a reply…":"Share your thoughts about this chapter…"} required/><button className="button button-dark" disabled={busy||!body.trim()}><Send size={16}/> {replyTo?"Post reply":"Post comment"}</button></form>:<p className="chapter-signin-note"> <Link href="/login">Sign in</Link> to join the discussion.</p>}
   {notice&&<p className="reader-message">{notice} {!userId&&<Link href="/login">Sign in</Link>}</p>}
   <div className="chapter-comment-list">{comments.filter(comment=>!comment.parent_id).map(comment=>{const renderComment=(item:CommentRow,depth=0):ReactNode=>{const person=profiles[item.user_id];return <article className={depth?"chapter-comment chapter-comment-reply":"chapter-comment"} key={item.id}><div className="chapter-comment-avatar">{person?.avatar_url?<img src={person.avatar_url} alt=""/>:(person?.display_name||person?.username||"R").slice(0,1).toUpperCase()}</div><div><strong>{person?.display_name||person?.username||"DSquare reader"}</strong><time>{new Date(item.created_at).toLocaleString()}</time><p>{item.body}</p>{userId&&<button type="button" className="text-link" onClick={()=>{setReplyTo(item);setNotice("");}}>Reply</button>}{comments.filter(child=>child.parent_id===item.id).map(child=>renderComment(child,depth+1))}</div></article>;};return renderComment(comment);})}{!comments.length&&<p className="muted">No comments yet. Start the conversation.</p>}</div>
  </div>
 </section>;
}
