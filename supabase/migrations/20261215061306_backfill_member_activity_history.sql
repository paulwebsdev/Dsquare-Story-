with activity as (
 select s.author_id user_id,'story_published'::text event_type,'Published the story "'||s.title||'"' summary,'story'::text entity_type,s.id entity_id,s.title entity_title,'/story/'||s.slug entity_path,coalesce(s.published_at,s.created_at,now()) occurred_at,jsonb_build_object('source_table','stories','source_key',s.id::text) metadata from public.stories s where s.status='published'
 union all
 select s.author_id,'chapter_published','Published chapter '||c.chapter_number||' "'||c.title||'" in "'||s.title||'"','chapter',c.id,c.title,'/story/'||s.slug||'/chapter/'||c.chapter_number,coalesce(c.updated_at,c.created_at,now()),jsonb_build_object('source_table','chapters','source_key',c.id::text) from public.chapters c join public.stories s on s.id=c.story_id where c.is_published=true
 union all
 select l.user_id,'story_liked','Liked the story "'||s.title||'"','story',s.id,s.title,'/story/'||s.slug,l.created_at,jsonb_build_object('source_table','story_likes','source_key',l.user_id::text||':'||l.story_id::text) from public.story_likes l join public.stories s on s.id=l.story_id
 union all
 select c.author_id,case when c.parent_id is null then 'story_comment' else 'story_reply' end,case when c.parent_id is null then 'Commented on "' else 'Replied in "' end||s.title||'"','story',s.id,s.title,'/story/'||s.slug,c.created_at,jsonb_build_object('source_table','comments','source_key',c.id::text) from public.comments c join public.stories s on s.id=c.story_id
 union all
 select f.follower_id,'user_followed','Followed @'||coalesce(p.username,'a member'),'profile',p.id,coalesce(p.display_name,p.username,'Member'),case when p.username is not null then '/writer/'||p.username else null end,f.created_at,jsonb_build_object('source_table','follows','source_key',f.follower_id::text||':'||f.following_id::text) from public.follows f join public.profiles p on p.id=f.following_id
 union all
 select l.user_id,'chapter_liked','Liked chapter '||l.chapter_number||' of "'||s.title||'"','chapter',s.id,s.title,'/story/'||s.slug||'/chapter/'||l.chapter_number,l.created_at,jsonb_build_object('source_table','chapter_likes','source_key',l.user_id::text||':'||l.story_slug||':'||l.chapter_number::text) from public.chapter_likes l join public.stories s on s.slug=l.story_slug
 union all
 select c.user_id,case when c.parent_id is null then 'chapter_comment' else 'chapter_reply' end,case when c.parent_id is null then 'Commented on chapter ' else 'Replied in chapter ' end||c.chapter_number||' of "'||s.title||'"','chapter',s.id,s.title,'/story/'||s.slug||'/chapter/'||c.chapter_number,c.created_at,jsonb_build_object('source_table','chapter_comments','source_key',c.id::text) from public.chapter_comments c join public.stories s on s.slug=c.story_slug
 union all
 select r.user_id,'story_reviewed','Rated "'||s.title||'" '||r.rating||'/5','story',s.id,s.title,'/story/'||s.slug,r.created_at,jsonb_build_object('source_table','story_reviews','source_key',r.id::text) from public.story_reviews r join public.stories s on s.id=r.story_id
 union all
 select b.user_id,'story_saved','Saved "'||s.title||'" to their library','story',s.id,s.title,'/story/'||s.slug,b.created_at,jsonb_build_object('source_table','bookmarks','source_key',b.user_id::text||':'||b.story_id::text) from public.bookmarks b join public.stories s on s.id=b.story_id
 union all
 select b.creator_id,'story_boosted','Boosted "'||s.title||'" with the '||b.package_code||' package','story',s.id,s.title,'/story/'||s.slug,b.created_at,jsonb_build_object('source_table','story_boosts','source_key',b.id::text,'coins_spent',b.cost_coins,'duration_days',b.duration_days) from public.story_boosts b join public.stories s on s.id=b.story_id
 union all
 select h.user_id,case when h.completed_at is null then 'reading_started' else 'chapter_completed' end,case when h.completed_at is null then 'Started reading "' else 'Finished reading a chapter of "' end||s.title||'"','story',s.id,s.title,'/story/'||s.slug,coalesce(h.completed_at,h.last_read_at,h.created_at,now()),jsonb_build_object('source_table','reading_history','source_key',h.id::text) from public.reading_history h join public.stories s on s.id=h.story_id
)
insert into public.member_activity_events(user_id,event_type,summary,entity_type,entity_id,entity_title,entity_path,occurred_at,metadata)
select a.user_id,a.event_type,a.summary,a.entity_type,a.entity_id,a.entity_title,a.entity_path,a.occurred_at,a.metadata
from activity a where a.user_id is not null
and not exists(select 1 from public.member_activity_events e where e.user_id=a.user_id and e.metadata->>'source_table'=a.metadata->>'source_table' and e.metadata->>'source_key'=a.metadata->>'source_key');