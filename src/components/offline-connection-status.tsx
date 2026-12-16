"use client";
import {useCallback,useEffect,useState} from "react";
import {Cloud,CloudOff,RefreshCw} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
import {getOfflineActions,syncOfflineActions} from "@/lib/offline-action-queue";
export function OfflineConnectionStatus(){
 const [state,setState]=useState<"online"|"offline"|"syncing"|"pending">("online");
 const [pending,setPending]=useState(0);
 const sync=useCallback(async()=>{
  if(!navigator.onLine||!document.visibilityState||document.visibilityState==="hidden")return;
  try{const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user){const rows=await getOfflineActions();setPending(rows.length);setState(rows.length?"pending":"online");return;}
   const rows=await getOfflineActions();setPending(rows.length);const own=rows.filter(row=>row.userId===user.id);if(!own.length){setState(rows.length?"pending":"online");return;}
   setState("syncing");window.dispatchEvent(new Event("dsquare-sync-start"));const result=await syncOfflineActions(db,user.id);setPending(result.pending);window.dispatchEvent(new Event("dsquare-sync-finished"));setState(result.pending?"pending":"online");
  }catch{setState("pending");}
 },[]);
 useEffect(()=>{
  const update=()=>{if(!navigator.onLine)setState("offline");else void sync();};
  const syncing=()=>setState("syncing");
  const finished=()=>{void getOfflineActions().then(rows=>{setPending(rows.length);setState(rows.length?"pending":navigator.onLine?"online":"offline");}).catch(()=>setState(navigator.onLine?"online":"offline"));};
  const onVisible=()=>{if(document.visibilityState==="visible")void sync();};
  void getOfflineActions().then(rows=>setPending(rows.length)).catch(()=>{});
  update();window.addEventListener("online",update);window.addEventListener("offline",update);window.addEventListener("focus",update);document.addEventListener("visibilitychange",onVisible);window.addEventListener("dsquare-sync-start",syncing);window.addEventListener("dsquare-sync-finished",finished);
  return()=>{window.removeEventListener("online",update);window.removeEventListener("offline",update);window.removeEventListener("focus",update);document.removeEventListener("visibilitychange",onVisible);window.removeEventListener("dsquare-sync-start",syncing);window.removeEventListener("dsquare-sync-finished",finished);};
 },[sync]);
 if(state==="online"&&!pending)return null;
 const offline=state==="offline";
 return <div role="status" aria-live="polite" className="offline-connection-banner" style={{position:"sticky",top:0,zIndex:90,display:"flex",justifyContent:"center",alignItems:"center",gap:8,padding:"7px 12px",fontSize:13,background:"var(--surface)",color:"var(--ink)",borderBottom:"1px solid var(--line)"}}>
  {offline?<CloudOff size={15}/>:<RefreshCw size={15}/>}
  <span>{offline?"You're offline. Saved chapters and local drafts remain available.":state==="syncing"?"Syncing saved changes…":pending+" change"+(pending===1?"":"s")+" waiting to sync."}</span>
  {(offline||pending>0)&&<a href="/offline" style={{textDecoration:"underline"}}>Offline library</a>}
 </div>;
}
