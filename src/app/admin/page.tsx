import {redirect} from "next/navigation";
import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import {AdminControlCenter} from "@/components/admin-control-center";
import {AdminEmailTest} from "@/components/admin-email-test";
export const dynamic="force-dynamic";
export const metadata={title:"Admin dashboard"};
export default async function AdminPage(){
 const db=await createClient();
 if(!db)redirect("/login");
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect("/login");
 const trustedAdminIds = new Set(["f33ec3d0-bf28-4127-bb3e-c5998f329c56"]);
 if(user.app_metadata?.role!=="admin"&&!trustedAdminIds.has(user.id))redirect("/");
 return <div className="container"><div className="page-hero"><span className="eyebrow">DSQUARE STORIES CONTROL CENTRE</span><h1>Admin dashboard</h1><p>Manage platform content, members, categories and community safety from one place.</p><p><Link className="button button-outline" href="/admin/advertising">Open advertising management centre →</Link> <Link className="button button-outline" href="/admin/competitions">Manage creator competitions →</Link> <Link className="button button-outline" href="/admin/withdrawals">Manage creator withdrawals →</Link> <Link className="button button-outline" href="/admin/referrals">Manage referrals →</Link> <Link className="button button-outline" href="/admin/images">Manage images →</Link> <Link className="button button-outline" href="/admin/editorial-authors">Manage editorial authors →</Link></p></div><AdminEmailTest/><AdminControlCenter/></div>;
}