import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {ModerationDashboard} from "@/components/moderation-dashboard";
export const dynamic="force-dynamic";
export const metadata={title:"Moderation dashboard"};
export default async function AdminPage(){const db=await createClient();if(!db)redirect("/login");const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");if(user.app_metadata?.role!=="admin")redirect("/");return <div className="container narrow"><div className="page-hero"><span className="eyebrow">TRUST & SAFETY</span><h1>Moderation dashboard</h1><p>Review reports and take action on content. Admin access is controlled by trusted Supabase app metadata.</p></div><ModerationDashboard/></div>}
