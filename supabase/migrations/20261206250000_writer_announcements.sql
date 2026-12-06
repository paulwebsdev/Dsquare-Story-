create table if not exists public.writer_announcements (
 id uuid primary key default gen_random_uuid(),
 writer_id uuid not null references public.profiles(id) on delete cascade,
 title text not null check(char_length(trim(title)) between 3 and 120),
 message text not null check(char_length(trim(message)) between 3 and 1200),
 is_published boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists writer_announcements_writer_created_idx on public.writer_announcements(writer_id,created_at desc);
alter table public.writer_announcements enable row level security;
drop policy if exists "Public read published writer announcements" on public.writer_announcements;
create policy "Public read published writer announcements" on public.writer_announcements for select to anon,authenticated using (is_published or writer_id=(select auth.uid()) or private.is_dsquare_admin());
drop policy if exists "Writers create own announcements" on public.writer_announcements;
create policy "Writers create own announcements" on public.writer_announcements for insert to authenticated with check (writer_id=(select auth.uid()));
drop policy if exists "Writers update own announcements" on public.writer_announcements;
create policy "Writers update own announcements" on public.writer_announcements for update to authenticated using (writer_id=(select auth.uid())) with check (writer_id=(select auth.uid()));
drop policy if exists "Writers delete own announcements" on public.writer_announcements;
create policy "Writers delete own announcements" on public.writer_announcements for delete to authenticated using (writer_id=(select auth.uid()));
grant select,insert,update,delete on public.writer_announcements to authenticated;
grant select on public.writer_announcements to anon;

alter table public.notification_preferences
 add column if not exists writer_announcement_notifications boolean not null default true;
create or replace function private.user_wants_notification(p_user uuid,p_type text)
returns boolean language sql stable security definer set search_path=''
as $$
 select case p_type
  when 'new_follower' then coalesce((select new_follower_notifications from public.notification_preferences where user_id=p_user),true)
  when 'story_liked' then coalesce((select story_like_notifications from public.notification_preferences where user_id=p_user),true)
  when 'new_comment' then coalesce((select comment_notifications from public.notification_preferences where user_id=p_user),true)
  when 'new_reply' then coalesce((select reply_notifications from public.notification_preferences where user_id=p_user),true)
  when 'new_chapter' then coalesce((select new_chapter_notifications from public.notification_preferences where user_id=p_user),true)
  when 'new_story' then coalesce((select new_story_notifications from public.notification_preferences where user_id=p_user),true)
  when 'creator_level_up' then coalesce((select creator_level_notifications from public.notification_preferences where user_id=p_user),true)
  when 'writer_announcement' then coalesce((select writer_announcement_notifications from public.notification_preferences where user_id=p_user),true)
  else true end;
$$;
revoke all on function private.user_wants_notification(uuid,text) from public,anon,authenticated;

create or replace function private.notify_writer_announcement()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.is_published is not true then return new; end if;
 if tg_op='UPDATE' and old.is_published is true then return new; end if;
 insert into public.notifications(recipient_id,actor_id,type,message)
 select f.follower_id,new.writer_id,'writer_announcement','posted a writer announcement: '||left(new.title,120)
 from public.follows f
 where f.following_id=new.writer_id
   and f.follower_id<>new.writer_id
   and private.user_wants_notification(f.follower_id,'writer_announcement')
 on conflict do nothing;
 return new;
end;
$$;
drop trigger if exists notify_writer_announcement_event on public.writer_announcements;
create trigger notify_writer_announcement_event
after insert or update of is_published on public.writer_announcements
for each row execute function private.notify_writer_announcement();
