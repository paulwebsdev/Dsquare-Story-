"use client";
import {useEffect,useState} from "react";
import {Cloud,CloudOff,RefreshCw} from "lucide-react";
export function OfflineConnectionStatus(){
 const [state,setState]=useState<"online"|"offline"|"syncing">("online");
 useEffect(()=>{
  const update=()=>setState(navigator.onLine?"online":"offline");
  const syncing=()=>setState("syncing");
  update();
  window.addEventListener("online",update);
  window.addEventListener("offline",update);
  window.addEventListener("dsquare-sync-start",syncing);
  window.addEventListener("dsquare-sync-finished",update);
  return()=>{window.removeEventListener("online",update);window.removeEventListener("offline",update);window.removeEventListener("dsquare-sync-start",syncing);window.removeEventListener("dsquare-sync-finished",update);};
 },[]);
 if(state==="online")return null;
 return <div role="status" aria-live="polite" className="offline-connection-banner" style={{position:"sticky",top:0,zIndex:90,display:"flex",justifyContent:"center",alignItems:"center",gap:8,padding:"7px 12px",fontSize:13,background:"var(--surface)",color:"var(--ink)",borderBottom:"1px solid var(--line)"}}>
  {state==="offline"?<CloudOff size={15}/>:<RefreshCw size={15}/>}
  <span>{state==="offline"?"You're offline. Saved chapters and local drafts remain available.":"Syncing saved changes…"}</span>
  {state==="offline"&&<a href="/offline" style={{textDecoration:"underline"}}>Offline library</a>}
 </div>;
}