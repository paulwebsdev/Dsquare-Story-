"use client";
import {useState} from "react";
import {Download} from "lucide-react";
export function StoryExportButton({slug}:{slug:string}){
 const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");
 async function download(){setBusy(true);setNotice("");try{const response=await fetch("/api/stories/"+encodeURIComponent(slug)+"/export");if(!response.ok)throw new Error("Export is not available right now.");const blob=await response.blob();const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=slug+".txt";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);setNotice("Story text downloaded. Premium chapters are excluded unless your account has unlocked them.");}catch(e){setNotice(e instanceof Error?e.message:"Could not export this story.");}finally{setBusy(false);}}
 return <div className="story-export-control"><button type="button" className="button button-outline" onClick={()=>void download()} disabled={busy}><Download size={16}/>{busy?"Preparing…":"Download story"}</button>{notice&&<small role="status">{notice}</small>}</div>;
}
