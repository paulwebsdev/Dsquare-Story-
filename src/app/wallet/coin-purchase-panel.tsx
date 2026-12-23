"use client";
import {useEffect,useState} from "react";
import {useRouter,useSearchParams} from "next/navigation";
import {showToast} from "@/components/toast-notifications";
type CoinPackage={id:string;name:string;coin_amount:number;price_minor:number;currency:string;bonus_coins:number};
export default function CoinPurchasePanel({packages,testMode}:{packages:CoinPackage[];testMode:boolean}){
 const [busy,setBusy]=useState<string|null>(null);
 const [message,setMessage]=useState("");
 const router=useRouter();const params=useSearchParams();
 useEffect(()=>{
  const payment=params.get("payment"),reference=params.get("reference");
  if(payment!=="success"||!reference)return;
  let active=true;
  fetch("/api/paystack/verify?reference="+encodeURIComponent(reference),{method:"GET",cache:"no-store"})
   .then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Payment verification failed.");return d;})
   .then(d=>{if(active){setMessage(d.already_processed?"This payment was already credited.":"Payment confirmed. Your D-Coins have been added.");showToast(d.already_processed?"This payment was already credited.":"Payment successful! Your D-Coins have been added to your wallet.","success");router.refresh();}})
   .catch(e=>{if(active){setMessage(e instanceof Error?e.message:"Unable to verify payment. Please refresh and try again.");showToast(e instanceof Error?e.message:"Unable to verify payment.","error");}})
   .finally(()=>{if(active)router.replace("/wallet");});
  return()=>{active=false;};
 },[params,router]);
 async function buy(id:string){
  setBusy(id);setMessage("");showToast("Preparing secure Paystack checkout…","info");
  try{const r=await fetch("/api/paystack/initialize",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({package_id:id})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not start checkout.");if(!d.authorization_url)throw new Error("Paystack did not return a checkout link.");window.location.assign(d.authorization_url);}
  catch(e){setMessage(e instanceof Error?e.message:"Checkout could not be started.");showToast(e instanceof Error?e.message:"Checkout could not be started.","error");setBusy(null);}
 }
 return <section className="app-section" aria-labelledby="buy-coins-title">
  <div className="app-section-heading"><h2 id="buy-coins-title">Buy D-Coins</h2>{testMode?<span className="eyebrow">TEST MODE</span>:null}</div>
  <p className="muted">{testMode?"Test checkout only. Paystack test mode does not charge real money.":"Choose a package to add D-Coins to your wallet."}</p>
  {message||((params.get("payment")==="success"&&params.get("reference"))?"Checking your payment with Paystack…":"")?<p role="status" className="empty-state">{message||"Checking your payment with Paystack…"}</p>:null}
  <div className="money-list">{packages.map(pack=><article key={pack.id}>
   <div><strong>{Number(pack.coin_amount).toLocaleString()} D-Coins{pack.bonus_coins?" + "+Number(pack.bonus_coins).toLocaleString()+" bonus":""}</strong><small>{pack.name}</small></div>
   <div><strong>₦{(Number(pack.price_minor)/100).toLocaleString("en-NG")}</strong><button type="button" className="button button-dark" disabled={busy!==null} onClick={()=>buy(pack.id)}>{busy===pack.id?"Opening…":"Buy"}</button></div>
  </article>)}</div>
 </section>;
}
