import {redirect} from "next/navigation";
import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import {AdminAdvertisingManager} from "@/components/admin-advertising-manager";
export const dynamic="force-dynamic";
export const metadata={title:"Advertising management"};
export default async function AdminAdvertisingPage(){
 const db=await createClient();if(!db)redirect("/login");const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");
 const trusted=new Set(["f33ec3d0-bf28-4127-b7ec-c5998f329c56"]);if(user.app_metadata?.role!=="admin"&&!trusted.has(user.id))redirect("/");
 return <div className="container"><div className="page-hero"><span className="eyebrow">DSQUARE STORIES · REVENUE</span><h1>Advertising management</h1><p>Manage advertiser applications, package pricing, campaign reviews, payments and performance.</p><Link href="/admin" className="text-link">← Back to admin dashboard</Link></div><AdminAdvertisingManager/></div>;
}
