drop policy if exists "Published chapters or own story chapters are readable" on public.chapters;
create policy "Free published chapters or own story chapters are readable"
on public.chapters for select to anon, authenticated
using (
  (is_published and not is_premium and exists (
    select 1 from public.stories s where s.id=story_id and s.status='published'
  ))
  or exists (
    select 1 from public.stories s where s.id=story_id and s.author_id=(select auth.uid())
  )
);
drop policy if exists "Users create own progress" on public.reading_progress;
create policy "Users create own progress" on public.reading_progress
for insert to authenticated
with check (
  (select auth.uid())=user_id
  and (chapter_id is null or exists(select 1 from public.chapters c where c.id=chapter_id and c.story_id=reading_progress.story_id))
);
drop policy if exists "Users update own progress" on public.reading_progress;
create policy "Users update own progress" on public.reading_progress
for update to authenticated
using ((select auth.uid())=user_id)
with check (
  (select auth.uid())=user_id
  and (chapter_id is null or exists(select 1 from public.chapters c where c.id=chapter_id and c.story_id=reading_progress.story_id))
);