"use client";
import {useEffect,useState} from "react";

type ToastType="success"|"error"|"info"|"warning";
type ToastItem={id:number;message:string;type:ToastType};
let nextToastId=0;
export function showToast(message:string,type:ToastType="info"){
 if(typeof window==="undefined"||!message)return;
 window.dispatchEvent(new CustomEvent("dsquare:toast",{detail:{message,type}}));
}
export function ToastNotifications(){
 const [items,setItems]=useState<ToastItem[]>([]);
 useEffect(()=>{
  const listener=(event:Event)=>{
   const detail=(event as CustomEvent<{message?:string;type?:ToastType}>).detail;
   if(!detail?.message)return;
   const id=++nextToastId;
   const item:ToastItem={id,message:detail.message,type:detail.type||"info"};
   setItems(current=>[...current,item].slice(-4));
   window.setTimeout(()=>setItems(current=>current.filter(toast=>toast.id!==id)),4800);
  };
  window.addEventListener("dsquare:toast",listener);
  return()=>window.removeEventListener("dsquare:toast",listener);
 },[]);
 function dismiss(id:number){setItems(current=>current.filter(item=>item.id!==id));}
 return <div className="dsquare-toast-region" aria-live="polite" aria-relevant="additions text" aria-label="Activity notifications">
  {items.map(item=><div key={item.id} className={"dsquare-toast dsquare-toast-"+item.type} role={item.type==="error"?"alert":"status"}>
   <span className="dsquare-toast-icon" aria-hidden="true">{item.type==="success"?"✓":item.type==="error"?"!":item.type==="warning"?"⚠":"i"}</span>
   <p>{item.message}</p>
   <button type="button" aria-label="Dismiss notification" onClick={()=>dismiss(item.id)}>×</button>
  </div>)}
 </div>;
}
