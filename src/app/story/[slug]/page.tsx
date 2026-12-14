import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {CommunityPanel} from "@/components/community-panel";
import {StoryViewTracker} from "@/components/story-view-tracker";
import {AdPlacement} from "@/components/ad-placement";
import {StoryShare} from "@/components/story-share";
import {getLegacyStory} from "@/lib/legacy-stories";
import {CreatorGift} from "@/components/creator-gift";
import {ReadingListAction} from "@/components/reading-list-action";
import {SimilarStories} from "@/components/similar-stories";
import {StoryReviews} from "@/components/story-reviews";
import {StoryExportButton} from "@/components/story-export-button";
export const dynamic="force-dynamic";
export async function generateMetadata({params}:{params:Promise<{slug:string}>}) {
 const {slug}=await params;
 const legacy=getLegacyStory(slug);
 const base=(process.env.NEXT_PUBLIC_SITE_URL||"https://dsquarestories.name.ng").replace(/\/+$/, "");
 const url=base+`/story/${encodeURIComponent(slug)}`;
 const fallbackImage=base+`/api/og/story/${encodeURIComponent(slug)}`;
 if(legacy) {
  const image=legacy.coverImageUrl||fallbackImage;
  return {
   title:legacy.title,
   description:legacy.synopsis,
   alternates:{canonical:url},
   openGraph:{type:"article",url,siteName:"DSquare Stories",title:legacy.title,description:legacy.synopsis,images:[{url:image,alt:legacy.title}]},
   twitter:{card:"summary_large_image",title:legacy.title,description:legacy.synopsis,images:[image]}
  };
 }
 const db=await createClient();
 if(!db)return {title:"Story | DSquare Stories"};
 const {data}=await db.from("stories").select("title,synopsis,published_at,cover_image_url").eq("slug",slug).eq("status","published").maybeSingle();
 if(!data)return {title:"Story | DSquare Stories",description:"Read stories on DSquare Stories."};
 const title=data.title||"Story";
 const description=(data.synopsis||"Read this story on DSquare Stories.").replace(/\s+/g," ").trim().slice(0,300);
 const image=typeof data.cover_image_url==="string"&&data.cover_image_url.trim()?data.cover_image_url.trim():fallbackImage;
 return {
  title,
  description,
  alternates:{canonical:url},
  openGraph:{type:"article",url,siteName:"DSquare Stories",title,description,images:[{url:image,alt:title}],...(data.published_at?{publishedTime:data.published_at}:{})},
  twitter:{card:"summary_large_image",title,description,images:[image]}
 };
}
export default async function StoryPage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const legacy=getLegacyStory(slug);if(legacy)return <div className="app-page story-page"><div className="story-hero-card"><div className="story-hero-cover">{legacy.coverImageUrl?<img decoding="async" src={legacy.coverImageUrl} alt={legacy.title}/>:<span>✧</span>}</div><div className="story-hero-info"><span className="eyebrow">DSQUARE OFFICIAL ARCHIVE · {legacy.categoryName}</span><h1>{legacy.title}</h1><span className="story-status-badge status-completed">Completed</span><p className="story-author">By <strong>DSquare Stories</strong></p><p>{legacy.synopsis}</p><div className="story-primary-actions"><span>{legacy.chapters.length} chapters</span><Link className="button button-dark" href={`/story/${slug}/chapter/${legacy.chapters[0]?.number||1}`}>Start reading →</Link></div><StoryShare title={legacy.title} synopsis={legacy.synopsis}/></div></div><section className="app-section"><div className="app-section-heading"><div><span className="eyebrow">DSQUARE OFFICIAL COLLECTION</span><h2>Chapters</h2></div></div><div className="story-chapter-list">{legacy.chapters.map(ch=><Link href={`/story/${slug}/chapter/${ch.number}`} key={ch.id}><span>Chapter {ch.number}</span><strong>{ch.chapterTitle||ch.title}</strong><span>Read →</span></Link>)}</div></section></div>;const db=await createClient();if(!db)notFound();const {data:story}=await db.from("stories").select("id,author_id,category_id,title,slug,synopsis,cover_image_url,content_rating,published_at,completion_status,series_parent_id,series_chapter_number,profiles!stories_author_id_fkey(display_name,username),categories!stories_category_id_fkey(name,slug)").eq("slug",slug).eq("status","published").maybeSingle();if(!story){const {data:oldSeries}=await db.from("stories").select("id").eq("slug",slug).maybeSingle();if(oldSeries){const {data:firstChapter}=await db.from("stories").select("slug").eq("series_parent_id",oldSeries.id).eq("series_chapter_number",1).eq("status","published").maybeSingle();if(firstChapter)redirect("/story/"+firstChapter.slug);}notFound();}const {data:activeBoost}=await db.from("story_boosts").select("id").eq("story_id",story.id).eq("status","active").gt("ends_at",new Date().toISOString()).limit(1).maybeSingle();const {data:chapters}=await db.from("published_chapter_catalog").select("id,chapter_number,title,is_premium").eq("story_id",story.id).order("chapter_number");const author=Array.isArray(story.profiles)?story.profiles[0]:story.profiles;const category=Array.isArray(story.categories)?story.categories[0]:story.categories;const canonical=(process.env.NEXT_PUBLIC_SITE_URL||"https://dsquarestories.name.ng").replace(/\/+$/,"")+"/story/"+encodeURIComponent(slug);const structuredData={"@context":"https://schema.org","@type":"Book","name":story.title,"description":story.synopsis||"Read this story on DSquare Stories.","url":canonical,"author":{"@type":"Person","name":author?.display_name||author?.username||"DSquare Stories","url":author?.username?((process.env.NEXT_PUBLIC_SITE_URL||"https://dsquarestories.name.ng").replace(/\/+$/,"")+"/writer/"+author.username):undefined},"image":story.cover_image_url||undefined,"genre":category?.name,"datePublished":story.published_at||undefined,"publisher":{"@type":"Organization","name":"DSquare Stories","url":process.env.NEXT_PUBLIC_SITE_URL||"https://dsquarestories.name.ng"}};return <div className="app-page story-page"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structuredData).replace(/</g,"\\u003c")}}/><StoryViewTracker storyId={story.id} authorId={story.author_id}/><div className="story-hero-card"><div className="story-hero-cover">{story.cover_image_url?<img decoding="async" src={story.cover_image_url} alt={story.title}/>:<span>✧</span>}</div><div className="story-hero-info"><span className="eyebrow">{category?.name||"DSQUAREWEB STORY"} · {story.content_rating}</span><h1>{story.title}</h1>{activeBoost&&<span className="story-status-badge">Promoted</span>}<span className={"story-status-badge status-"+(story.completion_status||"ongoing")}>{story.completion_status==="completed"?"Completed":story.completion_status==="hiatus"?"On hiatus":"Ongoing"}</span><p className="story-author">By {author?.username?<Link href={`/writer/${author.username}`}>{author.display_name||author.username}</Link>:(author?.display_name||"DSquare Stories writer")}</p><div className="story-description-block"><span className="eyebrow">ABOUT THIS STORY</span><p>{story.synopsis||"The writer has not added a description yet."}</p></div><div className="story-primary-actions"><span>{chapters?.length||0} chapters</span>{chapters?.length?<Link className="button button-dark" href={`/story/${slug}/chapter/${chapters[0].chapter_number}`}>Start reading →</Link>:<span className="muted">Chapters coming soon</span>}</div><StoryShare title={story.title} synopsis={story.synopsis||""} storyId={story.id}/><ReadingListAction storyId={story.id}/><StoryExportButton slug={story.slug}/></div></div><section className="app-section"><AdPlacement placement="story"/></section><section className="app-section"><div className="app-section-heading"><div><span className="eyebrow">THE READING LIST</span><h2>Chapters</h2></div></div>{chapters?.length ? (slug === "behind-school-walls-f84038" ? <div className="story-parts-list">{[{number:1,title:"The New Girl",start:1,end:15},{number:2,title:"Secrets and Betrayals",start:16,end:30},{number:3,title:"The Truth We Couldn't Hide",start:31,end:40}].map(part => { const partChapters=chapters.filter(ch => ch.chapter_number >= part.start && ch.chapter_number <= part.end); return partChapters.length ? <section className="story-part-block" key={part.number}><div className="app-section-heading"><div><span className="eyebrow">PART {part.number} · CHAPTERS {part.start}–{part.end}</span><h3>{part.title}</h3></div><span>{partChapters.length} chapters</span></div><div className="story-chapter-list">{partChapters.map(ch => <Link href={"/story/"+slug+"/chapter/"+ch.chapter_number} key={ch.id}><span>Chapter {ch.chapter_number}</span><strong>{ch.title}</strong><span>{ch.is_premium ? "Premium · Locked" : "Read →"}</span></Link>)}</div></section> : null; })}</div> : <div className="story-chapter-list">{chapters.map(ch => <Link href={"/story/"+slug+"/chapter/"+ch.chapter_number} key={ch.id}><span>Chapter {ch.chapter_number}</span><strong>{ch.title}</strong><span>{ch.is_premium ? "Premium · Locked" : "Read →"}</span></Link>)}</div>) : <div className="empty-state"><p>The writer has not published any chapters yet.</p></div>}</section><SimilarStories storyId={story.id} categoryId={story.category_id||null}/><CreatorGift creatorId={story.author_id} storyId={story.id}/><CommunityPanel storyId={story.id} authorId={story.author_id}/><StoryReviews storyId={story.id} authorId={story.author_id}/></div>;
}
