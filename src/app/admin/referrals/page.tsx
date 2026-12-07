import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export const metadata={title:"Referral Management"};
export default async function AdminReferralsPage(){
 const db=await createClient();if(!db)redirect("/login");
 const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");
 if(user.app_metadata?.role!=="admin"&&user.id!=="f33ec3d0-bf28-4127-bbb3-c5998f329c56")redirect("/");
 const {data:rows}=await db.from("referrals").select("id,referrer_id,referred_user_id,referral_code,status,read_completed,comment_completed,like_completed,share_completed,referrer_reward,referred_reward,created_at,qualified_at").order("created_at",{ascending:false}).limit(250);
 const list=rows||[];
 return <div className="app-page"><section className="money-hero"><span className="eyebrow">ADMINISTRATION</span><h1>Referral management</h1><p>Review active-reader referrals and reward qualification.</p></section><section className="money-stats"><div><span>Total referrals</span><strong>{list.length}</strong></div><div><span>Qualified</span><strong>{list.filter(x=>x.status==="qualified").length}</strong></div><div><span>In progress</span><strong>{list.filter(x=>x.status==="in_progress").length}</strong></div></section><section className="app-section"><div className="app-section-heading"><h2>Recent referrals</h2></div>{list.length?<div className="money-list">{list.map(x=><article key={x.id}><div><strong>{x.referral_code} · {x.status}</strong><small>Inviter {x.referrer_id.slice(0,8)}… · Reader {x.referred_user_id.slice(0,8)}…</small><small>{[x.read_completed,x.comment_completed,x.like_completed,x.share_completed].filter(Boolean).length}/4 activities · {new Date(x.created_at).toLocaleString()}</small></div><div><strong>{x.status==="qualified"?"Qualified":"Pending"}</strong><small>{x.status==="qualified"?"+"+x.referrer_reward+"/+"+x.referred_reward+" D-Coins":"Not rewarded"}</small></div></article>)}</div>:<div className="empty-state"><p>No referrals yet.</p></div>}</section></div>;
}