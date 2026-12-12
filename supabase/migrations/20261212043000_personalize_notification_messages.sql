-- Personalised notification copy: include the actor and relevant story/chapter.
create or replace function private.notify_follow()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_name text;
begin
 select coalesce(nullif(btrim(display_name),''),nullif(username,''),'Someone') into v_name
 from public.profiles where id=new.follower_id;
 if private.user_wants_notification(new.following_id,'new_follower') then
  insert into public.notifications(recipient_id,actor_id,type,message)
  values(new.following_id,new.follower_id,'new_follower',v_name||' started following you')
  on conflict do nothing;
 end if;
 return new;
end;
$$;

create or replace function private.notify_story_like()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_owner uuid; v_name text; v_title text;
begin
 select author_id,title into v_owner,v_title from public.stories where id=new.story_id;
 select coalesce(nullif(btrim(display_name),''),nullif(username,''),'Someone') into v_name
 from public.profiles where id=new.user_id;
 if v_owner is not null and v_owner<>new.user_id and private.user_wants_notification(v_owner,'story_liked') then
  insert into public.notifications(recipient_id,actor_id,type,story_id,message)
  values(v_owner,new.user_id,'story_liked',new.story_id,v_name||' liked your story "'||left(coalesce(v_title,'Untitled'),140)||'"');
 end if;
 return new;
end;
$$;

create or replace function private.notify_comment()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_owner uuid; v_parent_author uuid; v_target uuid; v_type text; v_name text; v_title text;
begin
 select author_id,title into v_owner,v_title from public.stories where id=new.story_id;
 select coalesce(nullif(btrim(display_name),''),nullif(username,''),'Someone') into v_name
 from public.profiles where id=new.author_id;
 if new.parent_id is not null then
  select author_id into v_parent_author from public.comments where id=new.parent_id;
  v_target:=v_parent_author; v_type:='new_reply';
 else v_target:=v_owner; v_type:='new_comment'; end if;
 if v_target is not null and v_target<>new.author_id and private.user_wants_notification(v_target,v_type) then
  insert into public.notifications(recipient_id,actor_id,type,story_id,comment_id,message)
  values(v_target,new.author_id,v_type,new.story_id,new.id,
   case when new.parent_id is null then v_name||' commented on your story "'||left(coalesce(v_title,'Untitled'),140)||'"'
   else v_name||' replied to your comment on "'||left(coalesce(v_title,'Untitled'),140)||'"' end);
 end if;
 return new;
end;
$$;

create or replace function private.notify_new_story()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_name text;
begin
 if new.status<>'published' then return new; end if;
 if tg_op='UPDATE' and old.status in ('published','under_review') then return new; end if;
 select coalesce(nullif(btrim(display_name),''),nullif(username,''),'A writer') into v_name
 from public.profiles where id=new.author_id;
 insert into public.notifications(recipient_id,actor_id,type,story_id,message)
 select f.follower_id,new.author_id,'new_story',new.id,v_name||' published a new story: "'||left(new.title,140)||'"'
 from public.follows f where f.following_id=new.author_id and f.follower_id<>new.author_id
 and private.user_wants_notification(f.follower_id,'new_story') on conflict do nothing;
 return new;
end;
$$;

create or replace function private.notify_new_chapter()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_author uuid; v_name text; v_story_title text;
begin
 if new.is_published is not true then return new; end if;
 if tg_op='UPDATE' and old.is_published is true then return new; end if;
 select s.author_id,s.title into v_author,v_story_title from public.stories s
 where s.id=new.story_id and s.status='published';
 if v_author is null then return new; end if;
 select coalesce(nullif(btrim(display_name),''),nullif(username,''),'A writer') into v_name
 from public.profiles where id=v_author;
 insert into public.notifications(recipient_id,actor_id,type,story_id,message)
 select f.follower_id,v_author,'new_chapter',new.story_id,
 v_name||' published a new chapter: "'||left(new.title,120)||'" in "'||left(coalesce(v_story_title,'Untitled'),120)||'"'
 from public.follows f where f.following_id=v_author and f.follower_id<>v_author
 and coalesce((select np.new_chapter_notifications from public.notification_preferences np where np.user_id=f.follower_id),true)
 on conflict do nothing;
 return new;
end;
$$;
