import {ImageLibraryManager} from "@/components/image-upload-field";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export const metadata={title:"My images"};
export default async function ImagesPage(){const db=await createClient();if(!db)redirect("/login");const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");return <div className="container app-page"><div className="page-hero"><span className="eyebrow">DSQUARE IMAGES</span><h1>My image library</h1><p>Manage the photos you have uploaded for your stories and profile.</p></div><ImageLibraryManager/></div>;}
