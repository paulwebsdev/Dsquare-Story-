drop view public.published_chapter_catalog;
create table public.published_chapter_catalog(
 id uuid primary key references public.chapters(id) on delete cascade,
 story_id uuid not null references public.stories(id) on delete cascade,
 chapter_number integer not null,
 title text not null,
 is_premium boolean not null,
 unique(story_id,chapter_number)
);
create index published_chapter_catalog_story_order_idx on public.published_chapter_catalog(story_id,chapter_number);
alter table public.published_chapter_catalog enable row level security;
create policy "Published chapter metadata is public" on public.published_chapter_catalog for select to anon,authenticated using(exists(select 1 from public.stories s where s.id=story_id and s.status='published'));
grant select on public.published_chapter_catalog to anon,authenticated;
insert into public.published_chapter_catalog(id,story_id,chapter_number,title,is_premium)
select c.id,c.story_id,c.chapter_number,c.title,c.is_premium from public.chapters c join public.stories s on s.id=c.story_id where c.is_published=true and s.status='published';
create or replace function private.sync_chapter_catalog() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then delete from public.published_chapter_catalog where id=old.id;return old;end if;
 if new.is_published and exists(select 1 from public.stories s where s.id=new.story_id and s.status='published') then
  insert into public.published_chapter_catalog(id,story_id,chapter_number,title,is_premium) values(new.id,new.story_id,new.chapter_number,new.title,new.is_premium)
  on conflict(id) do update set story_id=excluded.story_id,chapter_number=excluded.chapter_number,title=excluded.title,is_premium=excluded.is_premium;
 else delete from public.published_chapter_catalog where id=new.id;end if;
 return new;
end; $$;
create or replace function private.sync_story_catalog() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='published' then
  insert into public.published_chapter_catalog(id,story_id,chapter_number,title,is_premium) select c.id,c.story_id,c.chapter_number,c.title,c.is_premium from public.chapters c where c.story_id=new.id and c.is_published=true
  on conflict(id) do update set story_id=excluded.story_id,chapter_number=excluded.chapter_number,title=excluded.title,is_premium=excluded.is_premium;
 else delete from public.published_chapter_catalog where story_id=new.id;end if;
 return new;
end; $$;
revoke all on function private.sync_chapter_catalog() from public,anon,authenticated;
revoke all on function private.sync_story_catalog() from public,anon,authenticated;
create trigger sync_chapter_catalog after insert or update or delete on public.chapters for each row execute function private.sync_chapter_catalog();
create trigger sync_story_catalog after update of status on public.stories for each row execute function private.sync_story_catalog();
