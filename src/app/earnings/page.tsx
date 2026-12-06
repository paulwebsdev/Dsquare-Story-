import {redirect} from "next/navigation";
import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import {CreatorWithdrawalPanel} from "@/components/creator-withdrawal-panel";
export const dynamic="force-dynamic";
export const metadata={title:"Creator Earnings"};
type Earning={id:string;source_type:string;gross_amount_minor:number;platform_fee_minor:number;net_amount_minor:number;currency:string;status:string;created_at:string};
type Reward={id:string;source_type:string;story_title:string|null;chapter_title:string|null;gross_coins:number;creator_coins:number;platform_fee_coins:number;message:string|null;created_at:string};
type Wallet={balance:number;lifetime_earned:number;lifetime_spent:number};
const money=(minor:number,currency:string)=>new Intl.NumberFormat("en",{style:"currency",currency:currency||"NGN"}).format(Number(minor||0)/100);
const date=(value:string)=>new Intl.DateTimeFormat("en",{dateStyle:"medium"}).format(new Date(value));
export default async function EarningsPage(){
 const db=await createClient();if(!db)redirect("/login");
 const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");
 const [{data:earningData},{data:rewardData},{data:walletData},{data:cashSummaryData}]=await Promise.all([
  db.from("creator_earnings").select("id,source_type,gross_amount_minor,platform_fee_minor,net_amount_minor,currency,status,created_at").eq("creator_id",user.id).order("created_at",{ascending:false}).limit(100),
  db.rpc("get_creator_reward_history",{p_limit:100}),
  db.from("dcoin_wallets").select("balance,lifetime_earned,lifetime_spent").eq("user_id",user.id).maybeSingle(),\n  db.rpc("get_creator_withdrawal_summary")
 ]);
 const rows=(earningData||[]) as Earning[];const rewardRows=(rewardData||[]) as Reward[];const wallet=(walletData||{balance:0,lifetime_earned:0,lifetime_spent:0}) as Wallet;\n const cashSummary=(cashSummaryData||{available_minor:0,reserved_minor:0,paid_minor:0}) as {available_minor:number;reserved_minor:number;paid_minor:number};
 const totals=new Map<string,{pending:number;available:number;paid:number;on_hold:number}>();
 for(const row of rows){const key=row.currency||"NGN";const item=totals.get(key)||{pending:0,available:0,paid:0,on_hold:0};if(row.status in item)item[row.status as keyof typeof item]+=Number(row.net_amount_minor||0);totals.set(key,item);}
 return <div className="app-page money-page">
  <section className="money-hero"><span className="eyebrow">WRITER MONETIZATION</span><h1>Creator earnings</h1><p>A transparent view of D-Coin rewards and any separately recorded cash earnings.</p><div className="earnings-note"><strong>Cash withdrawals are handled manually by the DSquare Stories team.</strong><span>Only reconciled, funded cash earnings are withdrawable. D-Coins are separate platform currency and cannot be cashed out.</span></div></section>
  <section className="money-stats"><div><span>D-Coins earned</span><strong>{wallet.lifetime_earned.toLocaleString()}</strong></div><div><span>D-Coin balance</span><strong>{wallet.balance.toLocaleString()}</strong></div><div><span>D-Coins spent</span><strong>{wallet.lifetime_spent.toLocaleString()}</strong></div><div><span>Cash available to withdraw</span><strong>{money(cashSummary.available_minor,"NGN")}</strong></div><div><span>Cash reserved</span><strong>{money(cashSummary.reserved_minor,"NGN")}</strong></div><div><span>Cash already paid</span><strong>{money(cashSummary.paid_minor,"NGN")}</strong></div></section>
  <CreatorWithdrawalPanel/>
  <section className="app-section"><div className="app-section-heading"><h2>Earnings history</h2><span className="muted">Latest 100</span></div>{rows.length?<div className="money-list">{rows.map(row=><article key={row.id}><div><strong>{row.source_type.replaceAll("_"," ")}</strong><small>{date(row.created_at)} · {row.status.replaceAll("_"," ")}</small></div><div className="money-positive">{money(row.net_amount_minor,row.currency)}<small>Gross {money(row.gross_amount_minor,row.currency)} · Fee {money(row.platform_fee_minor,row.currency)}</small></div></article>)}</div>:<div className="empty-state"><p>No cash earnings are recorded. Creator rewards currently arrive as D-Coins.</p></div>}</section>
  <section className="app-section"><div className="app-section-heading"><h2>D-Coin rewards history</h2><span className="muted">Latest 100 gifts and premium sales</span></div>{rewardRows.length?<div className="money-list">{rewardRows.map(reward=><article key={reward.id}><div><strong>{reward.source_type==="reader_gift"?"Reader gift":"Premium chapter sale"}</strong><small>{reward.story_title||"Story"}{reward.chapter_title?" · "+reward.chapter_title:""} · {date(reward.created_at)}</small>{reward.message&&<small>“{reward.message}”</small>}<small>Gross {reward.gross_coins.toLocaleString()} · Platform share {reward.platform_fee_coins.toLocaleString()} D-Coins</small></div><span className="money-positive">+{reward.creator_coins.toLocaleString()} D-Coins</span></article>)}</div>:<div className="empty-state"><p>Reader gifts and premium chapter sales will appear here as D-Coin rewards. Writers receive 90% of gifts and 80% of premium chapter prices.</p></div>}</section>
  <div className="money-next"><div><strong>Need your coin balance?</strong><p>See your wallet and D-Coin transaction history.</p></div><Link href="/wallet" className="button button-dark">Open wallet</Link></div>
 </div>;
}
