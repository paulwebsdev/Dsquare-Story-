create index if not exists bookmarks_story_id_idx on public.bookmarks(story_id);
create index if not exists reading_progress_chapter_id_idx on public.reading_progress(chapter_id);
create index if not exists reading_progress_story_id_idx on public.reading_progress(story_id);
create index if not exists story_tags_tag_id_idx on public.story_tags(tag_id);
drop policy if exists "Authors manage tags on own stories" on public.story_tags;
create policy "Authors add tags to own stories" on public.story_tags for insert to authenticated with check(exists(select 1 from public.stories s where s.id=story_id and s.author_id=(select auth.uid())));
create policy "Authors update tags on own stories" on public.story_tags for update to authenticated using(exists(select 1 from public.stories s where s.id=story_id and s.author_id=(select auth.uid()))) with check(exists(select 1 from public.stories s where s.id=story_id and s.author_id=(select auth.uid())));
create policy "Authors remove tags from own stories" on public.story_tags for delete to authenticated using(exists(select 1 from public.stories s where s.id=story_id and s.author_id=(select auth.uid())));