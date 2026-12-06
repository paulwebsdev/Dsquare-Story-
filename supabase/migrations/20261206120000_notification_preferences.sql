create table if not exists public.notification_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 new_follower_notifications boolean not null default true,
 story_like_notifications boolean not null default true,
 comment_notifications boolean not null default true,
 reply_notifications boolean not null default true,
 updated_at timestamptz not null default now()
);
alter table public.notification_preferences enable row level security;
drop policy if exists "Users read own notification preferences" on public.notification_preferences;
create policy "Users read own notification preferences" on public.notification_preferences
 for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "Users insert own notification preferences" on public.notification_preferences;
create policy "Users insert own notification preferences" on public.notification_preferences
 for insert to authenticated with check ((select auth.uid())=user_id);
drop policy if exists "Users update own notification preferences" on public.notification_preferences;
create policy "Users update own notification preferences" on public.notification_preferences
 for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
grant select,insert,update on public.notification_preferences to authenticated;

create or replace function private.user_wants_notification(p_user uuid,p_type text)
returns boolean language sql stable security definer set search_path=''
as $$
 select case p_type
  when 'new_follower' then coalesce((select new_follower_notifications from public.notification_preferences where user_id=p_user),true)
  when 'story_liked' then coalesce((select story_like_notifications from public.notification_preferences where user_id=p_user),true)
  when 'new_comment' then coalesce((select comment_notifications from public.notification_preferences where user_id=p_user),true)
  when 'new_reply' then coalesce((select reply_notifications from public.notification_preferences where user_id=p_user),true)
  else true end;
$$;
revoke all on function private.user_wants_notification(uuid,text) from public,anon,authenticated;

create or replace function private.notify_follow()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if private.user_wants_notification(new.following_id,'new_follower') then
  insert into public.notifications(recipient_id,actor_id,type,message)
  values(new.following_id,new.follower_id,'new_follower','started following you')
  on conflict do nothing;
 end if;
 return new;
end;
$$;

create or replace function private.notify_story_like()
returns trigger language plpgsql security definer set search_path=''
as $$
declare owner_id uuid;
begin
 select author_id into owner_id from public.stories where id=new.story_id;
 if owner_id is not null and owner_id<>new.user_id
    and private.user_wants_notification(owner_id,'story_liked') then
  insert into public.notifications(recipient_id,actor_id,type,story_id,message)
  values(owner_id,new.user_id,'story_liked',new.story_id,'liked your story');
 end if;
 return new;
end;
$$;

create or replace function private.notify_comment()
returns trigger language plpgsql security definer set search_path=''
as $$
declare owner_id uuid; parent_author uuid; target_id uuid; notice_type text;
begin
 select author_id into owner_id from public.stories where id=new.story_id;
 if new.parent_id is not null then
  select author_id into parent_author from public.comments where id=new.parent_id;
  target_id=parent_author; notice_type='new_reply';
 else
  target_id=owner_id; notice_type='new_comment';
 end if;
 if target_id is not null and target_id<>new.author_id
    and private.user_wants_notification(target_id,notice_type) then
  insert into public.notifications(recipient_id,actor_id,type,story_id,comment_id,message)
  values(target_id,new.author_id,notice_type,new.story_id,new.id,
   case when new.parent_id is null then 'commented on your story' else 'replied to your comment' end);
 end if;
 return new;
end;
$$;
