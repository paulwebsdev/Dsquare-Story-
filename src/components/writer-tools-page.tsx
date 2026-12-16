"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {createClient} from "@/lib/supabase/client";
import {WriterAnnouncementsManager} from "@/components/writer-announcements-manager";
import {CollaborationInbox} from "@/components/collaboration-inbox";
import {StoryCollaborators} from "@/components/story-collaborators";
type Story={id:string;title:string;author_id:string};
export function WriterToolsPage(){
 const [db]=useState(()=>createClient());const [userId,setUserId]=useState<string|null>(null);const [stories,setStories]=useState<Story[]>([]);const [loading,setLoading]=useState(true);
 useEffect(()=>{let alive=true;async function load(){const {data:{user}}=await db.auth.getUser();if(!user){window.location.replace("/login?next=/writer-tools");return;}const {data}=await db.from("stories").select("id,title,author_id").eq("author_id",user.id).order("updated_at",{ascending:false});if(!alive)return;setUserId(user.id);setStories((data||[]) as Story[]);setLoading(false);}void load();return()=>{alive=false;};},[db]);
 if(loading)return <main className="container"><div className="empty-state">Loading writer tools…</div></main>;
 return <main className="container writer-tools-page"><section className="page-hero writer-page-hero"><span className="eyebrow">EXTRA WRITER TOOLS</span><h1>Writer Tools</h1><p>Manage writing invitations, work with other writers and share updates with your readers. These tools are separate from your writing workspace.</p><div className="writer-actions"><Link className="button button-dark" href="/write">← Back to writing</Link><Link className="button button-outline" href="/writer-level">My Writer Level</Link><Link className="button button-outline" href="/my-stories">My Stories</Link></div></section>
 <CollaborationInbox userId={userId}/>
 <section className="writer-tools-collaborators"><div className="writer-level-section-head"><span className="eyebrow">TEAM WRITING</span><h2>Collaborate on your stories</h2><p className="muted">Invite another DSquare writer to help write or edit one of your stories.</p></div>{stories.length?stories.map(story=><StoryCollaborators key={story.id} storyId={story.id} storyAuthorId={story.author_id} currentUserId={userId||""}/>):<div className="empty-state"><p>Create a story first, then you can invite a co-writer or editor.</p><Link className="button button-dark" href="/write">Create a story</Link></div>}</section>
 <WriterAnnouncementsManager/>
 </main>;
}