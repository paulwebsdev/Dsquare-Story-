create or replace function private.notify_chapter_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid;
  v_title text;
  v_name text;
begin
  select s.author_id, s.title into v_owner, v_title
  from public.stories s where s.slug = new.story_slug;

  select coalesce(nullif(btrim(p.display_name), ''), nullif(p.username, ''), 'Someone')
  into v_name from public.profiles p where p.id = new.user_id;

  if v_owner is not null
     and v_owner <> new.user_id
     and private.user_wants_notification(v_owner, 'story_liked') then
    insert into public.notifications(recipient_id, actor_id, type, story_id, message)
    select v_owner, new.user_id, 'story_liked', s.id,
      v_name || ' liked chapter ' || new.chapter_number::text || ' of "' || left(coalesce(v_title, 'Untitled'), 140) || '"'
    from public.stories s where s.slug = new.story_slug;
  end if;
  return new;
end;
$function$;

create or replace function private.notify_chapter_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_story_id uuid;
  v_owner uuid;
  v_parent_author uuid;
  v_target uuid;
  v_type text;
  v_title text;
  v_name text;
begin
  select s.id, s.author_id, s.title
  into v_story_id, v_owner, v_title
  from public.stories s where s.slug = new.story_slug;

  select coalesce(nullif(btrim(p.display_name), ''), nullif(p.username, ''), 'Someone')
  into v_name from public.profiles p where p.id = new.user_id;

  if new.parent_id is not null then
    select cc.user_id into v_parent_author
    from public.chapter_comments cc where cc.id = new.parent_id;
    v_target := v_parent_author;
    v_type := 'new_reply';
  else
    v_target := v_owner;
    v_type := 'new_comment';
  end if;

  if v_story_id is not null
     and v_target is not null
     and v_target <> new.user_id
     and private.user_wants_notification(v_target, v_type) then
    insert into public.notifications(recipient_id, actor_id, type, story_id, message)
    values (
      v_target, new.user_id, v_type, v_story_id,
      case when new.parent_id is null
        then v_name || ' commented on chapter ' || new.chapter_number::text || ' of "' || left(coalesce(v_title, 'Untitled'), 140) || '"'
        else v_name || ' replied to your comment on chapter ' || new.chapter_number::text || ' of "' || left(coalesce(v_title, 'Untitled'), 140) || '"'
      end
    );
  end if;
  return new;
end;
$function$;

drop trigger if exists notify_chapter_like_event on public.chapter_likes;
create trigger notify_chapter_like_event
after insert on public.chapter_likes
for each row execute function private.notify_chapter_like();

drop trigger if exists notify_chapter_comment_event on public.chapter_comments;
create trigger notify_chapter_comment_event
after insert on public.chapter_comments
for each row execute function private.notify_chapter_comment();
