create or replace view public.published_chapter_catalog
with (security_barrier = true)
as
select c.id, c.story_id, c.chapter_number, c.title, c.is_premium
from public.chapters c
join public.stories s on s.id = c.story_id
where c.is_published = true
  and s.status = 'published';
revoke all on public.published_chapter_catalog from public, anon, authenticated;
grant select on public.published_chapter_catalog to anon, authenticated;