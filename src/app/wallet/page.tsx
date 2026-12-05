import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {createPaystackAdminClient} from "@/lib/paystack/server";
import CoinPurchasePanel from "./coin-purchase-panel";
export const dynamic="force-dynamic";
export const metadata={title:"D-Coin Wallet"};
type Wallet={balance:number;lifetime_earned:number;lifetime_spent:number};
type Tx={id:string;amount:number;balance_after:number;transaction_type:string;description:string;created_at:string};
type CoinPackage={id:string;name:string;coin_amount:number;price_minor:number;currency:string;bonus_coins:number};
const date=(value:string)=>new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
export default async function WalletPage(){
 const db=await createClient();if(!db)redirect("/login");
 const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");
 const testMode=process.env.PAYSTACK_MODE==="test"&&process.env.PAYSTACK_TEST_CHECKOUT_ENABLED==="true";
 const liveMode=process.env.PAYSTACK_MODE==="live";
 let purchasesOpen=testMode;
 const [{data:wallet},{data:transactions}]=await Promise.all([
  db.from("dcoin_wallets").select("balance,lifetime_earned,lifetime_spent").eq("user_id",user.id).maybeSingle(),
  db.from("dcoin_transactions").select("id,amount,balance_after,transaction_type,description,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(30)
 ]);
 const current=(wallet||{balance:0,lifetime_earned:0,lifetime_spent:0}) as Wallet;
 const rows=(transactions||[]) as Tx[];let packages:CoinPackage[]=[];
 if(testMode||liveMode){try{const admin=createPaystackAdminClient();if(liveMode){const {data:config}=await admin.from("monetization_config").select("enabled,dcoins_enabled").eq("id",1).maybeSingle();purchasesOpen=Boolean(config?.enabled&&config?.dcoins_enabled);}if(purchasesOpen){let query=admin.from("dcoin_packages").select("id,name,coin_amount,price_minor,currency,bonus_coins").eq("currency","NGN").order("display_order",{ascending:true});if(liveMode)query=query.eq("is_active",true);const {data}=await query;packages=(data||[]) as CoinPackage[];}}catch{packages=[];purchasesOpen=false;}}
 return <div className="app-page money-page">
  <section className="money-hero"><span className="eyebrow">YOUR DSQUARE WALLET</span><h1>D-Coin Wallet</h1><p>Keep track of your coins and activity across DSquare Stories.</p><div className="coin-balance"><span>Available balance</span><strong>{Number(current.balance).toLocaleString()} <small>D-Coins</small></strong>{!purchasesOpen?<span className="money-disabled">Coin purchases are not open yet.</span>:null}</div></section>
  <section className="money-stats"><div><span>Lifetime earned</span><strong>{Number(current.lifetime_earned).toLocaleString()}</strong></div><div><span>Lifetime spent</span><strong>{Number(current.lifetime_spent).toLocaleString()}</strong></div><div><span>Transactions</span><strong>{rows.length}</strong></div></section>
  {purchasesOpen&&packages.length?<CoinPurchasePanel packages={packages} testMode={testMode}/>:null}
  {purchasesOpen&&!packages.length?<section className="app-section"><p className="muted">No D-Coin packages are available yet.</p></section>:null}
  <section className="app-section"><div className="app-section-heading"><h2>Wallet activity</h2><span className="muted">Latest 30</span></div>
   {rows.length?<div className="money-list">{rows.map(row=><article key={row.id}><div><strong>{row.description||row.transaction_type.replaceAll("_"," ")}</strong><small>{row.transaction_type.replaceAll("_"," ")} · {date(row.created_at)}</small></div><div className={row.amount>=0?"money-positive":"money-negative"}>{row.amount>0?"+":""}{Number(row.amount).toLocaleString()}<small>Balance: {Number(row.balance_after).toLocaleString()}</small></div></article>)}</div>:<div className="empty-state"><p>Your D-Coin activity will appear here. Your wallet starts at zero until coins are earned or purchased through an approved platform process.</p></div>}
  </section>
  <section className="money-next"><div><strong>Are you a writer?</strong><p>View your creator earnings and the status of any rewards.</p></div><Link className="button button-dark" href="/earnings">Creator earnings</Link></section>
 </div>;
}
