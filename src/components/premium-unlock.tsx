"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {createClient} from "@/lib/supabase/client";
import {showToast} from "@/components/toast-notifications";
export function PremiumUnlock({chapterId,price}:{chapterId:string;price:number}){
 const router=useRouter();const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 async function unlock(){setBusy(true);setMessage("");const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user){setMessage("Please sign in before unlocking this chapter.");showToast("Sign in before unlocking this chapter.","warning");setBusy(false);return;}
 const {error}=await db.rpc("unlock_premium_chapter",{p_chapter_id:chapterId});if(error){setMessage(error.message.includes("not enough D-Coins")?"You don't have enough D-Coins. Visit your wallet to buy more.":error.message);setBusy(false);return;}
 setMessage("Chapter unlocked. The writer has received the D-Coin reward. Loading your chapter…");showToast("Premium chapter unlocked successfully.","success");router.refresh();setBusy(false);
 }
 return <div className="empty-state premium-unlock"><span className="eyebrow">PREMIUM CHAPTER</span><h3>Unlock this chapter</h3><p>Read the full chapter by spending {price.toLocaleString()} D-Coins. The writer receives 80% of the coins; the platform retains 20%. Your unlock is permanent on this account.</p><button className="button button-dark" disabled={busy||price<=0} onClick={()=>void unlock()}>{busy?"Processing…":`Unlock for ${price.toLocaleString()} D-Coins`}</button>{message&&<p role="status" className="reader-message">{message}</p>}</div>;
}