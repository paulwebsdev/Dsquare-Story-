import {redirect} from "next/navigation";
import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import {EditorialAuthorsManager} from "@/components/editorial-authors-manager";
import {EditorialStoryManager} from "@/components/editorial-story-manager";
import {EditorialFollowsManager} from "@/components/editorial-follows-manager";
export const dynamic="force-dynamic";
export const metadata={title:"Editorial authors"};
export default async function EditorialAuthorsPage(){
 const db=await createClient();if(!db)redirect("/login");
 const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");
 if(user.app_metadata?.role!=="admin"&&user.id!=="f33ec3d0-bf28-4127-bb3e-c5998f329c56")redirect("/");
 return <main className="app-page"><section className="page-hero"><span className="eyebrow">DSQUARE STORIES / ADMIN</span><h1>Editorial authors</h1><p>Manage DSquare-operated author profiles, bios and profile images. These are editorial accounts, not independent real people.</p><Link className="button button-outline" href="/admin">← Admin dashboard</Link></section><EditorialAuthorsManager/><EditorialFollowsManager/><EditorialStoryManager/></main>;
}