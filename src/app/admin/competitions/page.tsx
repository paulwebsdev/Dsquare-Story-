import {redirect} from "next/navigation";
import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import {AdminCompetitionsManager} from "@/components/admin-competitions-manager";
export const dynamic="force-dynamic";
export const metadata={title:"Creator competitions"};
export default async function AdminCompetitionsPage(){
 const db=await createClient();if(!db)redirect("/login");
 const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");
 const trustedAdminIds=new Set(["f33ec3d0-bf28-4127-b7ec-c5998f329c56"]);
 if(user.app_metadata?.role!=="admin"&&!trustedAdminIds.has(user.id))redirect("/");
 return <div className="container"><div className="page-hero"><span className="eyebrow">ADMIN CONTROL CENTRE</span><h1>Creator competitions</h1><p>Create and manage writing competitions for eligible creators.</p><Link className="text-link" href="/admin">← Back to admin dashboard</Link></div><AdminCompetitionsManager/></div>;
}
