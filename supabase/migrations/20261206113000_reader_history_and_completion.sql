create table if not exists public.reading_history (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 story_id uuid not null references public.stories(id) on delete cascade,
 chapter_id uuid not null references public.chapters(id) on delete cascade,
 progress_percent numeric(5,2) not null default 0 check (progress_percent >= 0 and progress_percent <= 100),
 last_read_at timestamptz not null default now(),
 completed_at timestamptz,
 created_at timestamptz not null default now(),
 unique(user_id,story_id,chapter_id)
);
create index if not exists reading_history_user_last_read_idx on public.reading_history(user_id,last_read_at desc);
alter table public.reading_history enable row level security;
drop policy if exists "Readers manage their own reading history" on public.reading_history;
create policy "Readers manage their own reading history"
on public.reading_history for all to authenticated
using ((select auth.uid())=user_id)
with check (
 (select auth.uid())=user_id
 and exists(select 1 from public.chapters c where c.id=chapter_id and c.story_id=reading_history.story_id)
);
grant select,insert,update,delete on public.reading_history to authenticated;
