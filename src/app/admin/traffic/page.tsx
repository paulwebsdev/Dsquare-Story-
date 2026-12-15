import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {SiteTrafficDashboard} from "@/components/site-traffic-dashboard";
export const dynamic="force-dynamic";
export const metadata={title:"Visitor activity"};
export default async function AdminTrafficPage(){
 const db=await createClient();if(!db)redirect("/login");
 const {data:{user}}=await db.auth.getUser();
 const adminId="f33ec3d0-bf28-4127-bb3e-c5998f329c56";
 if(!user||(user.id!==adminId&&user.app_metadata?.role!=="admin"))redirect("/");
 return <div className="container"><SiteTrafficDashboard/></div>;
}
