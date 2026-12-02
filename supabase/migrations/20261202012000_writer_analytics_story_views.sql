create table public.story_views(
 story_id uuid not null references public.stories(id) on delete cascade,
 viewer_id uuid not null references auth.users(id) on delete cascade,
 viewed_on date not null default (now() at time zone 'utc')::date,
 created_at timestamptz not null default now(),
 primary key(story_id,viewer_id,viewed_on)
);
create index story_views_story_date_idx on public.story_views(story_id,viewed_on desc);
alter table public.story_views enable row level security;
create policy "Signed-in readers record a daily story view" on public.story_views
 for insert to authenticated with check((select auth.uid())=viewer_id and exists(select 1 from public.stories s where s.id=story_id and s.status='published'));
create policy "Writers view analytics for own stories" on public.story_views
 for select to authenticated using(exists(select 1 from public.stories s where s.id=story_id and s.author_id=(select auth.uid())));
grant select,insert on public.story_views to authenticated;
