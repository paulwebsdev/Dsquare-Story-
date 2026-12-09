import {ImageLibraryManager} from "@/components/image-upload-field";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export const metadata={title:"Image management"};
export default async function AdminImagesPage(){const db=await createClient();if(!db)redirect("/login");const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");const trustedAdminIds=new Set(["f33ec3d0-bf28-4127-bb3e-c5998f329c56"]);if(user.app_metadata?.role!=="admin"&&!trustedAdminIds.has(user.id))redirect("/");return <div className="container app-page"><div className="page-hero"><span className="eyebrow">DSQUARE STORIES CONTROL CENTRE</span><h1>Image management</h1><p>Review uploaded images, file sizes and platform storage activity.</p></div><ImageLibraryManager admin/></div>;}
