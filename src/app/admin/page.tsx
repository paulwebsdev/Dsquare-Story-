import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {ModerationDashboard} from "@/components/moderation-dashboard";
import {WriterStudio} from "@/components/writer-studio";
export const dynamic="force-dynamic";
export const metadata={title:"Admin dashboard"};
export default async function AdminPage(){const db=await createClient();if(!db)redirect("/login");const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");if(user.app_metadata?.role!=="admin")redirect("/");return <div className="container narrow"><div className="page-hero"><span className="eyebrow">TRUST & SAFETY</span><h1>Admin dashboard</h1><p>Manage stories and review community reports. Admin access is controlled by trusted Supabase app metadata.</p></div><section className="section"><h2>Publish stories</h2><WriterStudio/></section><section className="section"><h2>Moderation</h2><ModerationDashboard/></section></div>}
