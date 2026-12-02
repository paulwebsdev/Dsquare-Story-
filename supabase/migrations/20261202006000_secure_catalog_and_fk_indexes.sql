create or replace view public.published_chapter_catalog with (security_invoker=true,security_barrier=true) as
select c.id,c.story_id,c.chapter_number,c.title,c.is_premium
from public.chapters c join public.stories s on s.id=c.story_id
where c.is_published=true and s.status='published';
create index if not exists comments_parent_id_idx on public.comments(parent_id);
create index if not exists content_reports_comment_id_idx on public.content_reports(comment_id);
create index if not exists content_reports_reporter_id_idx on public.content_reports(reporter_id);
create index if not exists content_reports_story_id_idx on public.content_reports(story_id);
create index if not exists notifications_actor_id_idx on public.notifications(actor_id);
create index if not exists notifications_comment_id_idx on public.notifications(comment_id);
create index if not exists notifications_story_id_idx on public.notifications(story_id);
create index if not exists stories_author_id_idx on public.stories(author_id);
