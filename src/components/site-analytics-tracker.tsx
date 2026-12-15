"use client";
import {useEffect} from "react";
import {usePathname} from "next/navigation";

type AnalyticsIds={visitorId:string;sessionId:string};
function getIds():AnalyticsIds{
 let visitorId=localStorage.getItem("dsquare-analytics-visitor");
 if(!visitorId){visitorId=crypto.randomUUID();localStorage.setItem("dsquare-analytics-visitor",visitorId);}
 let sessionId=sessionStorage.getItem("dsquare-analytics-session");
 if(!sessionId){sessionId=crypto.randomUUID();sessionStorage.setItem("dsquare-analytics-session",sessionId);}
 return {visitorId,sessionId};
}
function deviceType():"mobile"|"tablet"|"desktop"{
 const ua=navigator.userAgent;
 if(/ipad|tablet|playbook|silk/i.test(ua))return "tablet";
 if(/mobi|android|iphone|ipod/i.test(ua))return "mobile";
 return "desktop";
}
function safeReferrer(){
 try{if(!document.referrer)return null;const u=new URL(document.referrer);return u.origin+u.pathname.slice(0,300);}catch{return null;}
}
export function SiteAnalyticsTracker(){
 const pathname=usePathname();
 useEffect(()=>{
  if(!pathname)return;
  const ids=getIds();
  const device=deviceType();
  const send=(eventType:"page_view"|"click"|"heartbeat",extra:{label?:string|null;targetPath?:string|null;durationSeconds?:number}={})=>{
   const payload={...ids,eventType,path:pathname,deviceType:device,referrer:safeReferrer(),...extra};
   void fetch("/api/analytics/track",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),credentials:"same-origin",keepalive:true}).catch(()=>{});
  };
  send("page_view");
  let lastBeat=Date.now();
  const heartbeat=()=>{
   const now=Date.now();
   if(document.visibilityState==="visible"){
    const seconds=Math.max(0,Math.min(20,Math.floor((now-lastBeat)/1000)));
    if(seconds>=5)send("heartbeat",{durationSeconds:seconds});
   }
   lastBeat=now;
  };
  const interval=window.setInterval(heartbeat,15000);
  const onVisibility=()=>{if(document.visibilityState==="hidden")heartbeat();else lastBeat=Date.now();};
  const onPageHide=()=>heartbeat();
  const onClick=(event:MouseEvent)=>{
   const target=event.target;
   if(!(target instanceof Element))return;
   const element=target.closest("a,button,[role='button']");
   if(!element)return;
   const isAnchor=element instanceof HTMLAnchorElement;\n   const rawLabel=element.getAttribute("aria-label")||element.getAttribute("title")||(isAnchor?"Link clicked":element.textContent||"Button clicked");\n   const label=rawLabel.replace(/\s+/g," ").trim().slice(0,120);
   let targetPath:string|null=null;
   if(element instanceof HTMLAnchorElement&&element.href){
    try{const url=new URL(element.href);targetPath=url.origin===location.origin?url.pathname.slice(0,400):"external:"+url.host+url.pathname.slice(0,300);}catch{}
   }
   send("click",{label:label||"Unnamed control",targetPath});
  };
  document.addEventListener("click",onClick,true);
  document.addEventListener("visibilitychange",onVisibility);
  window.addEventListener("pagehide",onPageHide);
  return ()=>{
   heartbeat();
   window.clearInterval(interval);
   document.removeEventListener("click",onClick,true);
   document.removeEventListener("visibilitychange",onVisibility);
   window.removeEventListener("pagehide",onPageHide);
  };
 },[pathname]);
 return null;
}
