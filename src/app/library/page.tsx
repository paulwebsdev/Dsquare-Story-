import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {ReadingListsPanel} from "@/components/reading-lists-panel";
type StoryRelation={id:string;title:string;slug:string}|null;
type ChapterRelation={chapter_number:number;title:string}|null;
type ProgressRow={story_id:string;updated_at:string;progress_percent:number;stories:StoryRelation;chapters:ChapterRelation};
type BookmarkRow={created_at:string;stories:StoryRelation};
type HistoryRow={id:string;last_read_at:string;progress_percent:number;completed_at:string|null;stories:StoryRelation;chapters:ChapterRelation};
type CompletedStory={story_id:string;title:string;slug:string;cover_image_url:string|null;completed_at:string;chapter_count:number};
export const metadata={title:"My Library"};
export default async function LibraryPage(){
 const db=await createClient();if(!db)redirect("/login");
 const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");
 const [{data:progress},{data:bookmarks},{data:history},{data:completedData}]=await Promise.all([
  db.from("reading_progress").select("story_id,updated_at,progress_percent,stories(id,title,slug),chapters(chapter_number,title)").eq("user_id",user.id).order("updated_at",{ascending:false}),
  db.from("bookmarks").select("created_at,stories(id,title,slug)").eq("user_id",user.id).order("created_at",{ascending:false}),
  db.from("reading_history").select("id,last_read_at,progress_percent,completed_at,stories(id,title,slug),chapters(chapter_number,title)").eq("user_id",user.id).order("last_read_at",{ascending:false}).limit(50)
 ]);
 const completedRows=(completedData||[]) as CompletedStory[];const completedIds=new Set(completedRows.map(row=>row.story_id));const progressRows=((progress||[]) as unknown as ProgressRow[]).filter(row=>!completedIds.has(row.story_id));
 const bookmarkRows=(bookmarks||[]) as unknown as BookmarkRow[];
 const historyRows=(history||[]) as unknown as HistoryRow[];
 const completedRows=(completedData||[]) as CompletedStory[];
 return <div className="app-page library-page">
  <section className="library-welcome"><span className="eyebrow">YOUR PERSONAL SHELF</span><h1>My Library</h1><p>Pick up where you left off or return to a story you saved.</p></section>
  <section className="app-section"><div className="app-section-heading"><h2>Continue reading</h2></div>
   {progressRows.length?<div className="library-list">{progressRows.map((row)=><Link key={row.stories?.id||row.updated_at} href={row.stories?.slug&&row.chapters?.chapter_number?`/story/${row.stories.slug}/chapter/${row.chapters.chapter_number}`:"/discover"}><strong>{row.stories?.title||"Story"}</strong><span>{row.chapters?.title||"Continue reading"} · {Math.round(Math.min(100,Math.max(0,Number(row.progress_percent)||0)))}% read →</span><span className="library-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100,Math.max(0,Number(row.progress_percent)||0)))}><span style={{width:`${Math.min(100,Math.max(0,Number(row.progress_percent)||0))}%`}}/></span></Link>)}</div>:<div className="empty-state"><p>Your reading progress will appear here when you start a chapter.</p><Link href="/discover" className="button button-dark">Discover stories</Link></div>}
  </section>
  <ReadingListsPanel/>
  <section className="app-section"><div className="app-section-heading"><h2>Reading history</h2><span className="muted">Latest 50 chapters</span></div>
   {historyRows.length?<div className="library-list">{historyRows.map(row=><Link key={row.id} href={row.stories?.slug&&row.chapters?.chapter_number?"/story/"+row.stories.slug+"/chapter/"+row.chapters.chapter_number:"/discover"}><strong>{row.stories?.title||"Story"} · {row.chapters?.title||"Chapter"}</strong><span>{row.completed_at?"Completed":Math.round(Math.min(100,Math.max(0,Number(row.progress_percent)||0)))+"% read"} · {new Date(row.last_read_at).toLocaleDateString()} →</span></Link>)}</div>:<div className="empty-state"><p>Chapters you read will appear here, including completed chapters.</p></div>}
  </section>
  <section className="app-section"><div className="app-section-heading"><h2>Completed stories</h2><span className="muted">{completedRows.length} finished</span></div>{completedRows.length?<div className="library-list">{completedRows.map(row=><Link key={row.story_id} href={"/story/"+row.slug}><strong>{row.title}</strong><span>Finished all {row.chapter_count} published chapters · {new Date(row.completed_at).toLocaleDateString()} →</span></Link>)}</div>:<div className="empty-state"><p>Finish every published chapter in a story and it will appear here.</p></div>}</section>
  <section className="app-section"><div className="app-section-heading"><h2>Saved stories</h2></div>
   {bookmarkRows.length?<div className="library-list">{bookmarkRows.map((row)=><Link key={row.stories?.id||row.created_at} href={row.stories?.slug?`/story/${row.stories.slug}`:"/discover"}><strong>{row.stories?.title||"Story"}</strong><span>Open story →</span></Link>)}</div>:<div className="empty-state"><p>Save stories while reading and they will be kept here.</p></div>}
  </section>
 </div>;
}