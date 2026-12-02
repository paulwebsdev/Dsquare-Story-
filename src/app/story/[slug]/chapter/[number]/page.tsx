import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {ChapterReader} from "@/components/chapter-reader";
import {LegacyChapterReader} from "@/components/legacy-chapter-reader";
import {getLegacyStory,getLegacyChapter} from "@/lib/legacy-stories";
export default async function ChapterPage({params}:{params:Promise<{slug:string;number:string}>}){
 const {slug,number}=await params;const n=Number(number);if(!Number.isInteger(n)||n<1)notFound();
 const legacy=getLegacyStory(slug);
 if(legacy){const chapter=getLegacyChapter(legacy,n);if(!chapter)notFound();return <div className="reader-shell"><div className="reader-top"><Link href={`/story/${slug}`}>← {legacy.title}</Link><span>Chapter {n} of {legacy.chapters.length}</span></div><LegacyChapterReader storySlug={slug} chapterNumber={n} title={chapter.chapterTitle||chapter.title} body={chapter.contentHtml} previous={n>1?n-1:null} next={n<legacy.chapters.length?n+1:null}/></div>;}
 const db=await createClient();if(!db)notFound();const {data:story}=await db.from("stories").select("id,title,slug").eq("slug",slug).eq("status","published").maybeSingle();if(!story)notFound();const {data:chapters}=await db.from("published_chapter_catalog").select("id,chapter_number,title,is_premium").eq("story_id",story.id).order("chapter_number");const list=chapters||[];const index=list.findIndex(c=>c.chapter_number===n);if(index<0)notFound();const chapter=list[index];let body="";if(!chapter.is_premium){const {data}=await db.from("chapters").select("body").eq("id",chapter.id).maybeSingle();body=data?.body||"";}
 return <div className="reader-shell"><div className="reader-top"><Link href={`/story/${slug}`}>← {story.title}</Link><span>Chapter {chapter.chapter_number} of {list.length}</span></div><ChapterReader storyId={story.id} storySlug={slug} chapterId={chapter.id} chapterNumber={chapter.chapter_number} title={chapter.title} body={body} premium={chapter.is_premium} previous={list[index-1]?.chapter_number||null} next={list[index+1]?.chapter_number||null}/></div>;
}
