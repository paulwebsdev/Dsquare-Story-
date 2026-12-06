create index if not exists reading_history_chapter_id_idx on public.reading_history(chapter_id);
create index if not exists reading_history_story_id_idx on public.reading_history(story_id);
create index if not exists reading_list_items_story_id_idx on public.reading_list_items(story_id);
