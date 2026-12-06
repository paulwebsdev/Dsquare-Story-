"use client";
import {useState} from "react";
export function AdminEmailTest(){
 const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");
 async function send(){setBusy(true);setNotice("");try{const response=await fetch("/api/admin/email/test",{method:"POST"});const data=await response.json();setNotice(response.ok?data.message:data.error||"Email test failed.");}catch{setNotice("Could not contact the email test endpoint.");}finally{setBusy(false);}}
 return <section className="panel admin-email-test"><div><strong>Test email delivery</strong><p className="muted">Send a one-time test email to the email address on your administrator account.</p></div><button className="button button-outline" disabled={busy} onClick={()=>void send()}>{busy?"Sending…":"Send test email"}</button>{notice&&<p className="muted" role="status">{notice}</p>}</section>;
}
