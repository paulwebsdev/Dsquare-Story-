import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {AdminControlCenter} from "@/components/admin-control-center";
export const dynamic="force-dynamic";
export const metadata={title:"Admin dashboard"};
export default async function AdminPage(){
 const db=await createClient();
 if(!db)redirect("/login");
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect("/login");
 if(user.app_metadata?.role!=="admin")redirect("/");
 return <div className="container"><div className="page-hero"><span className="eyebrow">DSQUAREWEB CONTROL CENTRE</span><h1>Admin dashboard</h1><p>Manage platform content, members, categories and community safety from one place.</p></div><AdminControlCenter/></div>;
}