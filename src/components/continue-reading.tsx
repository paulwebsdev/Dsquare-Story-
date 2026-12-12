import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
type Row={story_id:string;chapter_id:string;progress_percent:number;updated_at:string;stories:{title:string;slug:string;cover_image_url:string|null}|{title:string;slug:string;cover_image_url:string|null}[]|null;chapters:{chapter_number:number;title:string}|{chapter_number:number;title:string}[]|null};
export async function ContinueReading(){
 const db=await createClient();if(!db)return null;const {data:{user}}=await db.auth.getUser();if(!user)return null;
 const [{data},{data:completed}]=await Promise.all([db.from("reading_progress").select("story_id,chapter_id,progress_percent,updated_at,stories(title,slug,cover_image_url),chapters(chapter_number,title)").eq("user_id",user.id).order("updated_at",{ascending:false}).limit(20),db.rpc("get_reader_completed_stories",{p_limit:100})]);
 const completedRows=(completed||[]) as {story_id:string}[];const completedIds=new Set(completedRows.map(row=>row.story_id));const rows=((data||[]) as unknown as Row[]).filter(row=>!completedIds.has(row.story_id)).slice(0,4);if(!rows.length)return null;
 // The stored percentage is the position inside the current chapter (needed for exact resume).
 // For this card, convert it to progress across all published chapters in the story.
 const storyIds=[...new Set(rows.map(row=>row.story_id))];
 const {data:publishedChapters}=await db.from("chapters").select("story_id,chapter_number").in("story_id",storyIds).eq("is_published",true);
 const chapterCounts=new Map<string,number>();
 for(const chapter of publishedChapters||[])chapterCounts.set(chapter.story_id,(chapterCounts.get(chapter.story_id)||0)+1);
 return <section className="app-section continue-reading"><div className="app-section-heading"><div><span className="eyebrow">PICK UP WHERE YOU LEFT OFF</span><h2>Continue reading</h2></div><Link href="/library">My Library →</Link></div><div className="continue-reading-grid">{rows.map(row=>{const story=Array.isArray(row.stories)?row.stories[0]:row.stories;const chapter=Array.isArray(row.chapters)?row.chapters[0]:row.chapters;const chapterPercent=Math.max(0,Math.min(100,Number(row.progress_percent)||0));const total=chapterCounts.get(row.story_id)||0;const percent=total>0&&chapter?.chapter_number?Math.max(0,Math.min(100,((chapter.chapter_number-1)+(chapterPercent/100))/total*100)):chapterPercent;return <Link className="continue-reading-card" key={row.story_id} href={story?.slug&&chapter?.chapter_number?"/story/"+story.slug+"/chapter/"+chapter.chapter_number:"/library"}>{story?.cover_image_url?<img src={story.cover_image_url} alt="" loading="lazy"/>:<span className="continue-cover">DS</span>}<span className="continue-copy"><strong>{story?.title||"Your story"}</strong><small>{chapter?.title||"Continue your chapter"}</small><span className="continue-progress"><i style={{width:percent+"%"}}/></span><small>{Math.round(percent)}% of story read</small></span></Link>;})}</div></section>;
}
