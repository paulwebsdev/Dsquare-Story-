import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {CommunityPanel} from "@/components/community-panel";
import {StoryViewTracker} from "@/components/story-view-tracker";
import {AdPlacement} from "@/components/ad-placement";
import {StoryShare} from "@/components/story-share";
import {getLegacyStory} from "@/lib/legacy-stories";
import {CreatorGift} from "@/components/creator-gift";
import {ReadingListAction} from "@/components/reading-list-action";
import {SimilarStories} from "@/components/similar-stories";
export async function generateMetadata({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const legacy=getLegacyStory(slug);
 if(legacy){const url=new URL(`/story/${encodeURIComponent(slug)}`,process.env.NEXT_PUBLIC_SITE_URL||"https://dsquareweb.name.ng").toString();return {title:legacy.title,description:legacy.synopsis,alternates:{canonical:url},openGraph:{type:"article",url,siteName:"DSquare Stories",title:legacy.title,description:legacy.synopsis,images:legacy.coverImageUrl?[{url:legacy.coverImageUrl,alt:legacy.title}]:[]},twitter:{card:"summary_large_image",title:legacy.title,description:legacy.synopsis,images:legacy.coverImageUrl?[legacy.coverImageUrl]:[]}};}
 const db=await createClient();
 if(!db)return {title:"Story | DSquareWeb"};
 const {data}=await db.from("stories").select("title,synopsis,cover_image_url,published_at,completion_status").eq("slug",slug).eq("status","published").maybeSingle();
 if(!data)return {title:"Story | DSquareWeb",description:"Read stories on DSquareWeb."};
 const title=data.title||"Story";
 const description=(data.synopsis||"Read this story on DSquareWeb.").replace(/\s+/g," ").trim().slice(0,300);
 const url=new URL(`/story/${encodeURIComponent(slug)}`,process.env.NEXT_PUBLIC_SITE_URL||"https://dsquareweb.name.ng").toString();
 const image=typeof data.cover_image_url==="string"&&/^https:\/\//i.test(data.cover_image_url)?data.cover_image_url:undefined;
 return {
  title,
  description,
  alternates:{canonical:url},
  openGraph:{type:"article",url,siteName:"DSquareWeb",title,description,...(image?{images:[{url:image,alt:title}]}:{}),...(data.published_at?{publishedTime:data.published_at}:{})},
  twitter:{card:image?"summary_large_image":"summary",title,description,...(image?{images:[image]}:{})}
 };
}
export default async function StoryPage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const legacy=getLegacyStory(slug);if(legacy)return <div className="app-page story-page"><div className="story-hero-card"><div className="story-hero-cover">{legacy.coverImageUrl?<img src={legacy.coverImageUrl} alt={legacy.title}/>:<span>✧</span>}</div><div className="story-hero-info"><span className="eyebrow">DSQUARE OFFICIAL ARCHIVE · {legacy.categoryName}</span><h1>{legacy.title}</h1><span className="story-status-badge status-completed">Completed</span><p className="story-author">By <strong>DSquare Stories</strong></p><p>{legacy.synopsis}</p><div className="story-primary-actions"><span>{legacy.chapters.length} chapters</span><Link className="button button-dark" href={`/story/${slug}/chapter/${legacy.chapters[0]?.number||1}`}>Start reading →</Link></div><StoryShare title={legacy.title}/></div></div><section className="app-section"><div className="app-section-heading"><div><span className="eyebrow">DSQUARE OFFICIAL COLLECTION</span><h2>Chapters</h2></div></div><div className="story-chapter-list">{legacy.chapters.map(ch=><Link href={`/story/${slug}/chapter/${ch.number}`} key={ch.id}><span>Chapter {ch.number}</span><strong>{ch.chapterTitle||ch.title}</strong><span>Read →</span></Link>)}</div></section></div>;const db=await createClient();if(!db)notFound();const {data:story}=await db.from("stories").select("id,author_id,category_id,title,slug,synopsis,cover_image_url,content_rating,published_at,completion_status,profiles!stories_author_id_fkey(display_name,username),categories!stories_category_id_fkey(name,slug)").eq("slug",slug).eq("status","published").maybeSingle();if(!story)notFound();const {data:activeBoost}=await db.from("story_boosts").select("id").eq("story_id",story.id).eq("status","active").gt("ends_at",new Date().toISOString()).limit(1).maybeSingle();const {data:chapters}=await db.from("published_chapter_catalog").select("id,chapter_number,title,is_premium").eq("story_id",story.id).order("chapter_number");const author=Array.isArray(story.profiles)?story.profiles[0]:story.profiles;const category=Array.isArray(story.categories)?story.categories[0]:story.categories;return <div className="app-page story-page"><StoryViewTracker storyId={story.id} authorId={story.author_id}/><div className="story-hero-card"><div className="story-hero-cover">{story.cover_image_url?<img src={story.cover_image_url} alt={story.title}/>:<span>✧</span>}</div><div className="story-hero-info"><span className="eyebrow">{category?.name||"DSQUAREWEB STORY"} · {story.content_rating}</span><h1>{story.title}</h1>{activeBoost&&<span className="story-status-badge">Promoted</span>}<span className={"story-status-badge status-"+(story.completion_status||"ongoing")}>{story.completion_status==="completed"?"Completed":story.completion_status==="hiatus"?"On hiatus":"Ongoing"}</span><p className="story-author">By {author?.username?<Link href={`/writer/${author.username}`}>{author.display_name||author.username}</Link>:(author?.display_name||"DSquareWeb writer")}</p><p>{story.synopsis}</p><div className="story-primary-actions"><span>{chapters?.length||0} chapters</span>{chapters?.length?<Link className="button button-dark" href={`/story/${slug}/chapter/${chapters[0].chapter_number}`}>Start reading →</Link>:<span className="muted">Chapters coming soon</span>}</div><StoryShare title={story.title}/><ReadingListAction storyId={story.id}/></div></div><section className="app-section"><AdPlacement placement="story"/></section><section className="app-section"><div className="app-section-heading"><div><span className="eyebrow">THE READING LIST</span><h2>Chapters</h2></div></div>{chapters?.length?<div className="story-chapter-list">{chapters.map(ch=><Link href={`/story/${slug}/chapter/${ch.chapter_number}`} key={ch.id}><span>Chapter {ch.chapter_number}</span><strong>{ch.title}</strong><span>{ch.is_premium?"Premium · Locked":"Read →"}</span></Link>)}</div>:<div className="empty-state"><p>The writer has not published any chapters yet.</p></div>}</section><SimilarStories storyId={story.id} categoryId={story.category_id||null}/><CreatorGift creatorId={story.author_id} storyId={story.id}/><CommunityPanel storyId={story.id} authorId={story.author_id}/></div>;
}
