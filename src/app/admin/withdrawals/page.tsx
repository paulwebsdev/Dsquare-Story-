import {redirect} from "next/navigation";
import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import {AdminWithdrawalManager} from "@/components/admin-withdrawal-manager";
export const dynamic="force-dynamic";
export const metadata={title:"Creator withdrawals"};
export default async function AdminWithdrawalsPage(){const db=await createClient();if(!db)redirect("/login");const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");const trusted=new Set(["f33ec3d0-bf28-4127-bb3e-c5998f329c56"]);if(user.app_metadata?.role!=="admin"&&!trusted.has(user.id))redirect("/");return <main className="app-page"><div className="page-hero"><span className="eyebrow">DSQUARE STORIES / ADMIN</span><h1>Creator withdrawals</h1><p>Review cash requests, reconcile creator earnings and record manual bank payments.</p><Link className="button button-outline" href="/admin">← Admin dashboard</Link></div><AdminWithdrawalManager/></main>}