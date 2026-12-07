import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {ReferralShareButton} from "@/components/referral-share-button";
export const dynamic="force-dynamic";
export const metadata={title:"Refer a Reader | DSquare Stories"};
export default async function ReferralsPage(){
 const db=await createClient();if(!db)redirect("/login");
 const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");
 const [{data:profile},{data:referrals}]=await Promise.all([
  db.from("profiles").select("referral_code").eq("id",user.id).maybeSingle(),
  db.from("referrals").select("id,referrer_id,referred_user_id,status,read_completed,comment_completed,like_completed,share_completed,referrer_reward,referred_reward,created_at").or("referrer_id.eq."+user.id+",referred_user_id.eq."+user.id).order("created_at",{ascending:false}).limit(100)
 ]);
 const code=profile?.referral_code||"";
 const link=(process.env.NEXT_PUBLIC_SITE_URL||"https://dsquarestories.name.ng")+"/signup?ref="+encodeURIComponent(code);
 const rows=referrals||[];const outgoing=rows.filter(r=>r.referrer_id===user.id);const qualified=outgoing.filter(r=>r.status==="qualified").length;
 const earned=outgoing.filter(r=>r.status==="qualified").reduce((n,r)=>n+Number(r.referrer_reward||30),0);
 return <div className="app-page"><section className="money-hero"><span className="eyebrow">GROW THE DSQUARE COMMUNITY</span><h1>Refer a Reader</h1><p>Invite friends. When they read a story, comment, like and share, you both earn D-Coins.</p><div className="coin-balance"><span>Your referral link</span><strong style={{fontSize:"clamp(14px,2vw,20px)",overflowWrap:"anywhere"}}>{link}</strong><ReferralShareButton url={link}/><p><Link className="text-link" href={"/signup?ref="+encodeURIComponent(code)}>Open sign-up page</Link></p></div></section>
 <section className="money-stats"><div><span>Invited</span><strong>{outgoing.length}</strong></div><div><span>Successful</span><strong>{qualified}</strong></div><div><span>D-Coins earned</span><strong>{earned}</strong></div></section>
 <section className="app-section"><div className="app-section-heading"><h2>How to earn rewards</h2></div><p>Each new reader must complete all four activities:</p><ol><li>Read at least one chapter to 95% or more.</li><li>Post a genuine comment of at least 10 characters that remains visible.</li><li>Like at least one story.</li><li>Use a story&apos;s Share button.</li></ol><p><strong>You receive 30 D-Coins; your invited friend receives 20 D-Coins.</strong> Rewards are credited once, after all requirements are complete.</p></section>
 <section className="app-section"><div className="app-section-heading"><h2>Your referrals</h2></div>{rows.length?<div className="money-list">{rows.map(r=>{const steps=[r.read_completed,r.comment_completed,r.like_completed,r.share_completed];const isReferrer=r.referrer_id===user.id;const reward=isReferrer?r.referrer_reward:r.referred_reward;return <article key={r.id}><div><strong>{isReferrer?"Invited reader":"Your referral bonus"}</strong><small>{steps.filter(Boolean).length}/4 activities completed · {r.status==="qualified"?"Reward sent":"In progress"}</small></div><div><strong>{r.status==="qualified"?"+"+reward:"—"}</strong><small>D-Coins</small></div></article>})}</div>:<div className="empty-state"><p>You haven&apos;t referred anyone yet. Share your referral link to get started.</p></div>}</section>
 <p><Link href="/wallet">View your D-Coin wallet →</Link></p></div>;
}