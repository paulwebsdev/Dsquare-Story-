"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import {createClient} from "@/lib/supabase/client";
import {showToast} from "@/components/toast-notifications";
type Ticket={id:string;subject:string;message:string;status:string;admin_reply:string;created_at:string;updated_at:string};
export function SupportForm(){
 const [db]=useState(()=>createClient());
 const [userEmail,setUserEmail]=useState("");
 const [ready,setReady]=useState(false);
 const [subject,setSubject]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [tickets,setTickets]=useState<Ticket[]>([]);
 const loadTickets=useCallback(async(userId:string)=>{const {data}=await db.from("support_tickets").select("id,subject,message,status,admin_reply,created_at,updated_at").eq("user_id",userId).order("created_at",{ascending:false}).limit(30);setTickets((data||[]) as Ticket[])},[db]);
 useEffect(()=>{let alive=true;void db.auth.getUser().then(async({data})=>{if(!alive)return;setUserEmail(data.user?.email||"");setReady(true);if(data.user)await loadTickets(data.user.id)});return()=>{alive=false}},[db,loadTickets]);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setNotice("");const {data:{user},error:authError}=await db.auth.getUser();if(authError||!user){setNotice("Please sign in before submitting a support request.");showToast("Please sign in before submitting a support request.","warning");setBusy(false);return}const {error}=await db.from("support_tickets").insert({user_id:user.id,email:user.email||null,subject:subject.trim(),message:message.trim(),priority:"normal",status:"open"});if(error){setNotice(error.message);showToast(`Support request failed: ${error.message}`,"error");}else{setNotice("Your support request has been sent.");showToast("Support request submitted successfully.","success");setSubject("");setMessage("");await loadTickets(user.id)}setBusy(false)}
 if(!ready)return <div className="panel">Loading support form…</div>;
 if(!userEmail)return <div className="panel"><h2>Sign in to contact support</h2><p>Support requests are linked to your account so the team can respond and track the conversation.</p><Link className="button button-dark" href="/login">Sign in</Link></div>;
 return <div className="support-stack"><form className="panel stack-form" onSubmit={submit}><p className="muted">Signed in as {userEmail}</p><label>Subject<input required minLength={3} maxLength={160} value={subject} onChange={e=>setSubject(e.target.value)}/></label><label>How can we help?<textarea required minLength={5} maxLength={5000} rows={7} value={message} onChange={e=>setMessage(e.target.value)}/></label><button className="button button-dark" disabled={busy}>{busy?"Sending…":"Submit support request"}</button>{notice&&<p role="status" className="muted">{notice}</p>}</form><section className="panel"><h2>Your support requests</h2>{tickets.length?tickets.map(t=><article className="support-ticket" key={t.id}><div className="support-ticket-head"><strong>{t.subject}</strong><span className="status-pill">{t.status.replaceAll("_"," ")}</span></div><p>{t.message}</p>{t.admin_reply&&<div className="support-reply"><b>DSquareWeb Support</b><p>{t.admin_reply}</p></div>}<small className="muted">Submitted {new Date(t.created_at).toLocaleString()}</small></article>):<p className="muted">Your submitted requests and support replies will appear here.</p>}</section></div>;
}
