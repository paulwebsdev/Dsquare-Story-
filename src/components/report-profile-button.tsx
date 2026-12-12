"use client";
import {useState} from "react";
import {createClient} from "@/lib/supabase/client";
export function ReportProfileButton({profileId}:{profileId:string}){
 const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");
 async function report(){
  const db=createClient();const {data:{user}}=await db.auth.getUser();
  if(!user){setNotice("Sign in to report this profile.");return;}
  if(user.id===profileId){setNotice("You cannot report your own profile.");return;}
  const reason=window.prompt("Briefly describe the concern (3–500 characters):");
  if(!reason||reason.trim().length<3)return;
  setBusy(true);setNotice("");
  const {error}=await db.from("content_reports").insert({reporter_id:user.id,reported_user_id:profileId,reason:reason.trim()});
  setNotice(error?"The report could not be submitted. Please try again.":"Report submitted. Our moderation team will review it.");
  setBusy(false);
 }
 return <span className="report-profile-action"><button type="button" className="button button-outline" disabled={busy} onClick={()=>void report()}>{busy?"Submitting…":"Report profile"}</button>{notice&&<small role="status">{notice}</small>}</span>;
}
