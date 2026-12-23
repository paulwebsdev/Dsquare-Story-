"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import {createClient} from "@/lib/supabase/client";
import {showToast} from "@/components/toast-notifications";
type Notice={id:string;type:string;message:string;is_read:boolean;created_at:string;story_id:string|null;stories:{slug:string}|{slug:string}[]|null};
const PAGE=25;
export function NotificationFeed(){
 const [db]=useState(()=>createClient());const [rows,setRows]=useState<Notice[]>([]);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const [hasMore,setHasMore]=useState(false);const cursorRef=useRef<Notice|null>(null);
 const load=useCallback(async(reset=false)=>{
  const {data:{user}}=await db.auth.getUser();if(!user){setMessage("Sign in to view notifications.");return;}
  let query=db.from("notifications").select("id,type,message,is_read,created_at,story_id,stories(slug)").eq("recipient_id",user.id).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(PAGE);
  const cursor=cursorRef.current;if(!reset&&cursor)query=query.or(`created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})`);
  const {data,error}=await query;if(error){setMessage(error.message);return;}
  const page=(data||[]) as Notice[];
  setRows(current=>{if(reset)return page;const seen=new Set(current.map(row=>row.id));return [...current,...page.filter(row=>!seen.has(row.id))];});
  cursorRef.current=page.length?page[page.length-1]:reset?null:cursor;
  setHasMore(page.length===PAGE);
 },[db]);
 useEffect(()=>{
  let channel:ReturnType<typeof db.channel>|null=null;let active=true;
  const t=window.setTimeout(async()=>{await load(true);const {data:{user}}=await db.auth.getUser();if(user&&active){channel=db.channel("notifications-"+user.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"notifications",filter:"recipient_id=eq."+user.id},payload=>{const incoming=payload.new as Notice;setRows(current=>[incoming,...current.filter(row=>row.id!==incoming.id)].slice(0,100));showToast(incoming.message,"info");}).subscribe();}},0);
  return()=>{active=false;window.clearTimeout(t);if(channel)void db.removeChannel(channel);};
 },[db,load]);
 async function mark(id:string){const {error}=await db.from("notifications").update({is_read:true}).eq("id",id);if(!error){setRows(v=>v.map(n=>n.id===id?{...n,is_read:true}:n));showToast("Notification marked as read.","success");}else showToast(error.message,"error");}
 async function markAll(){setBusy(true);const {data:{user}}=await db.auth.getUser();if(user){const {error}=await db.from("notifications").update({is_read:true}).eq("recipient_id",user.id).eq("is_read",false);if(error){setMessage(error.message);showToast(error.message,"error");}else {setRows(v=>v.map(n=>({...n,is_read:true})));showToast("All notifications marked as read.","success");}}setBusy(false);}
 return <div className="notification-list">{rows.some(n=>!n.is_read)&&<button className="button button-outline" onClick={markAll} disabled={busy}>Mark all as read</button>}{message&&<p className="muted">{message}</p>}{rows.length?rows.map(n=><article className={n.is_read?"notification-item":"notification-item unread"} key={n.id}><div><strong>{n.message}</strong>{(Array.isArray(n.stories)?n.stories[0]?.slug:n.stories?.slug)&&<Link className="text-link" href={n.type==="story_under_review"?"/write":n.type==="moderation_alert"?"/admin":"/story/"+(Array.isArray(n.stories)?n.stories[0]?.slug:n.stories?.slug)}>{n.type==="story_under_review"?"Open Writer Studio":n.type==="moderation_alert"?"Open moderation":"Open story"} →</Link>}<small>{new Date(n.created_at).toLocaleString()}</small></div>{!n.is_read&&<button className="text-link" onClick={()=>void mark(n.id)}>Mark read</button>}</article>):<div className="empty-state">No notifications yet. When readers follow or engage with your work, you’ll see it here.</div>}{hasMore&&<button className="button button-outline" disabled={busy} onClick={async()=>{setBusy(true);await load();setBusy(false);}}>Load older notifications</button>}</div>;
}
