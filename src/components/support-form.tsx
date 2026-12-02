"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {createClient} from "@/lib/supabase/client";

export function SupportForm(){
 const [db]=useState(()=>createClient());
 const [userEmail,setUserEmail]=useState("");
 const [ready,setReady]=useState(false);
 const [subject,setSubject]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 useEffect(()=>{let alive=true;void db.auth.getUser().then(({data})=>{if(alive){setUserEmail(data.user?.email||"");setReady(true)}});return()=>{alive=false}},[db]);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setNotice("");const {data:{user},error:authError}=await db.auth.getUser();if(authError||!user){setNotice("Please sign in before submitting a support request.");setBusy(false);return}const {error}=await db.from("support_tickets").insert({user_id:user.id,email:user.email||null,subject:subject.trim(),message:message.trim(),priority:"normal",status:"open"});if(error)setNotice(error.message);else{setNotice("Your support request has been sent. You can expect the team to review it.");setSubject("");setMessage("")}setBusy(false)}
 if(!ready)return <div className="panel">Loading support form…</div>;
 if(!userEmail)return <div className="panel"><h2>Sign in to contact support</h2><p>Support requests are linked to your account so the team can respond and track the conversation.</p><Link className="button button-dark" href="/login">Sign in</Link></div>;
 return <form className="panel stack-form" onSubmit={submit}><p className="muted">Signed in as {userEmail}</p><label>Subject<input required minLength={3} maxLength={160} value={subject} onChange={e=>setSubject(e.target.value)}/></label><label>How can we help?<textarea required minLength={5} maxLength={5000} rows={7} value={message} onChange={e=>setMessage(e.target.value)}/></label><button className="button button-dark" disabled={busy}>{busy?"Sending…":"Submit support request"}</button>{notice&&<p role="status" className="muted">{notice}</p>}</form>;
}
