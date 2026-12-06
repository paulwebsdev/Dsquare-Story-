create table if not exists public.reading_lists (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 name text not null check (char_length(trim(name)) between 1 and 60),
 description text check (description is null or char_length(description)<=240),
 is_public boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create unique index if not exists reading_lists_user_name_unique on public.reading_lists(user_id,lower(name));
create table if not exists public.reading_list_items (
 id uuid primary key default gen_random_uuid(),
 list_id uuid not null references public.reading_lists(id) on delete cascade,
 story_id uuid not null references public.stories(id) on delete cascade,
 created_at timestamptz not null default now(),
 unique(list_id,story_id)
);
create index if not exists reading_list_items_list_created_idx on public.reading_list_items(list_id,created_at desc);
alter table public.reading_lists enable row level security;
alter table public.reading_list_items enable row level security;
drop policy if exists "Readers view own or public lists" on public.reading_lists;
create policy "Readers view own or public lists" on public.reading_lists for select to anon,authenticated using (is_public or (select auth.uid())=user_id);
drop policy if exists "Readers create own lists" on public.reading_lists;
create policy "Readers create own lists" on public.reading_lists for insert to authenticated with check ((select auth.uid())=user_id);
drop policy if exists "Readers update own lists" on public.reading_lists;
create policy "Readers update own lists" on public.reading_lists for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
drop policy if exists "Readers delete own lists" on public.reading_lists;
create policy "Readers delete own lists" on public.reading_lists for delete to authenticated using ((select auth.uid())=user_id);
drop policy if exists "Readers view own or public list items" on public.reading_list_items;
create policy "Readers view own or public list items" on public.reading_list_items for select to anon,authenticated using (exists(select 1 from public.reading_lists l where l.id=list_id and (l.is_public or l.user_id=(select auth.uid()))));
drop policy if exists "Readers add items to own lists" on public.reading_list_items;
create policy "Readers add items to own lists" on public.reading_list_items for insert to authenticated with check (
 exists(select 1 from public.reading_lists l where l.id=list_id and l.user_id=(select auth.uid()))
 and exists(select 1 from public.stories s where s.id=story_id and s.status='published')
);
drop policy if exists "Readers remove items from own lists" on public.reading_list_items;
create policy "Readers remove items from own lists" on public.reading_list_items for delete to authenticated using (exists(select 1 from public.reading_lists l where l.id=list_id and l.user_id=(select auth.uid())));
grant select on public.reading_lists,public.reading_list_items to anon,authenticated;
grant insert,update,delete on public.reading_lists to authenticated;
grant insert,delete on public.reading_list_items to authenticated;
