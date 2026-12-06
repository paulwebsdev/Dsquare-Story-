alter table public.notification_preferences
 add column if not exists new_chapter_notifications boolean not null default true;

create or replace function private.notify_new_chapter()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare
 v_author uuid;
begin
 if new.is_published is not true then return new; end if;
 if tg_op='UPDATE' and old.is_published is true then return new; end if;
 select author_id into v_author from public.stories where id=new.story_id and status='published';
 if v_author is null then return new; end if;
 insert into public.notifications(recipient_id,actor_id,type,story_id,message)
 select f.follower_id,v_author,'new_chapter',new.story_id,
        'published a new chapter: '||left(new.title,140)
 from public.follows f
 where f.following_id=v_author
   and f.follower_id<>v_author
   and coalesce((select np.new_chapter_notifications from public.notification_preferences np where np.user_id=f.follower_id),true)
 on conflict do nothing;
 return new;
end;
$$;
drop trigger if exists notify_new_chapter_event on public.chapters;
create trigger notify_new_chapter_event
after insert or update of is_published on public.chapters
for each row execute function private.notify_new_chapter();
