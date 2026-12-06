alter table public.notification_preferences
 add column if not exists creator_level_notifications boolean not null default true;

create or replace function private.user_wants_notification(p_user uuid,p_type text)
returns boolean language sql stable security definer set search_path=''
as $$
 select case p_type
  when 'new_follower' then coalesce((select new_follower_notifications from public.notification_preferences where user_id=p_user),true)
  when 'story_liked' then coalesce((select story_like_notifications from public.notification_preferences where user_id=p_user),true)
  when 'new_comment' then coalesce((select comment_notifications from public.notification_preferences where user_id=p_user),true)
  when 'new_reply' then coalesce((select reply_notifications from public.notification_preferences where user_id=p_user),true)
  when 'new_chapter' then coalesce((select new_chapter_notifications from public.notification_preferences where user_id=p_user),true)
  when 'creator_level_up' then coalesce((select creator_level_notifications from public.notification_preferences where user_id=p_user),true)
  else true end;
$$;
revoke all on function private.user_wants_notification(uuid,text) from public,anon,authenticated;

create table if not exists private.creator_level_state (
 creator_id uuid primary key references auth.users(id) on delete cascade,
 highest_level integer not null default 1 check(highest_level between 1 and 5),
 updated_at timestamptz not null default now()
);

insert into private.creator_level_state(creator_id,highest_level)
select p.id,coalesce((private.creator_progress_for(p.id)->>'level')::integer,1)
from public.profiles p
on conflict(creator_id) do nothing;

create or replace function private.maybe_notify_creator_level_up(p_user uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare
 v_progress jsonb;
 v_level integer;
 v_previous integer;
 v_name text;
begin
 if p_user is null then return; end if;
 v_progress:=private.creator_progress_for(p_user);
 v_level:=coalesce((v_progress->>'level')::integer,1);
 v_name:=coalesce(v_progress->>'level_name','New Writer');
 insert into private.creator_level_state(creator_id,highest_level) values(p_user,1) on conflict(creator_id) do nothing;
 select highest_level into v_previous from private.creator_level_state where creator_id=p_user for update;
 if v_level>coalesce(v_previous,1) then
  update private.creator_level_state set highest_level=v_level,updated_at=now() where creator_id=p_user;
  if private.user_wants_notification(p_user,'creator_level_up') then
   insert into public.notifications(recipient_id,type,message)
   values(p_user,'creator_level_up','Congratulations! You reached '+v_name+'. Your new creator opportunities are now unlocked.');
  end if;
 end if;
end;
$$;
revoke all on function private.maybe_notify_creator_level_up(uuid) from public,anon,authenticated;

create or replace function private.creator_level_event()
returns trigger language plpgsql security definer set search_path=''
as $$
declare
 v_creator uuid;
begin
 if tg_table_name='follows' then
  v_creator:=new.following_id;
  if new.follower_id=v_creator then return new; end if;
 elsif tg_table_name='story_likes' then
  select author_id into v_creator from public.stories where id=new.story_id;
  if new.user_id=v_creator then return new; end if;
 elsif tg_table_name='story_views' then
  select author_id into v_creator from public.stories where id=new.story_id;
  if new.viewer_id=v_creator then return new; end if;
 elsif tg_table_name='stories' then
  if new.status<>'published' then return new; end if;
  v_creator:=new.author_id;
 end if;
 perform private.maybe_notify_creator_level_up(v_creator);
 return new;
end;
$$;
revoke all on function private.creator_level_event() from public,anon,authenticated;

drop trigger if exists creator_level_follow_event on public.follows;
create trigger creator_level_follow_event after insert on public.follows
for each row execute function private.creator_level_event();
drop trigger if exists creator_level_like_event on public.story_likes;
create trigger creator_level_like_event after insert on public.story_likes
for each row execute function private.creator_level_event();
drop trigger if exists creator_level_view_event on public.story_views;
create trigger creator_level_view_event after insert on public.story_views
for each row execute function private.creator_level_event();
drop trigger if exists creator_level_story_event on public.stories;
create trigger creator_level_story_event after insert or update of status on public.stories
for each row execute function private.creator_level_event();
