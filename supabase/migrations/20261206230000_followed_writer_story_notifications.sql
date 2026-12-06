alter table public.notification_preferences
 add column if not exists new_story_notifications boolean not null default true;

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
  else true end;
$$;
revoke all on function private.user_wants_notification(uuid,text) from public,anon,authenticated;

create or replace function private.notify_new_story()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.status<>'published' then return new; end if;
 if tg_op='UPDATE' and old.status='published' then return new; end if;
 insert into public.notifications(recipient_id,actor_id,type,story_id,message)
 select f.follower_id,new.author_id,'new_story',new.id,
        'published a new story: '||left(new.title,140)
 from public.follows f
 where f.following_id=new.author_id
   and f.follower_id<>new.author_id
   and private.user_wants_notification(f.follower_id,'new_story')
 on conflict do nothing;
 return new;
end;
$$;
drop trigger if exists notify_new_story_event on public.stories;
create trigger notify_new_story_event
after insert or update of status on public.stories
for each row execute function private.notify_new_story();
