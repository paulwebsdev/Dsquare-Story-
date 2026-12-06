create index if not exists content_reports_story_status_created_idx on public.content_reports(story_id,status,created_at) where story_id is not null;

create or replace function private.auto_hide_story_after_reports()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_count integer; v_author uuid; v_title text;
begin
 if new.story_id is null then return new; end if;
 select count(distinct r.reporter_id) into v_count
 from public.content_reports r
 join public.profiles p on p.id=r.reporter_id
 where r.story_id=new.story_id
   and r.status in ('open','reviewing')
   and r.created_at>=now()-interval '24 hours'
   and p.created_at<=now()-interval '24 hours';
 if v_count<5 then return new; end if;
 update public.stories set status='under_review',updated_at=now()
 where id=new.story_id and status='published'
 returning author_id,title into v_author,v_title;
 if v_author is not null then
  insert into public.notifications(recipient_id,type,story_id,message)
  values(v_author,'story_under_review',new.story_id,'Your story was temporarily hidden after multiple community reports. The moderation team will review it.');
  insert into public.notifications(recipient_id,actor_id,type,story_id,message)
  values('f33ec3d0-bf28-4127-b7ec-c5998f329c56'::uuid,v_author,'moderation_alert',new.story_id,'A story was automatically hidden after five or more reports: '||left(v_title,120));
 end if;
 return new;
end;
$$;
revoke all on function private.auto_hide_story_after_reports() from public,anon,authenticated;
drop trigger if exists auto_hide_story_report_threshold on public.content_reports;
create trigger auto_hide_story_report_threshold
after insert or update of status on public.content_reports
for each row execute function private.auto_hide_story_after_reports();

create or replace function private.guard_under_review_story()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if old.status='under_review' and new.status='published' and not private.is_dsquare_admin() then
  raise exception 'This story is awaiting moderation and can only be republished by an administrator.';
 end if;
 return new;
end;
$$;
revoke all on function private.guard_under_review_story() from public,anon,authenticated;
drop trigger if exists guard_under_review_story_status on public.stories;
create trigger guard_under_review_story_status
before update of status on public.stories
for each row execute function private.guard_under_review_story();

create or replace function private.notify_new_story()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.status<>'published' then return new; end if;
 if tg_op='UPDATE' and old.status in ('published','under_review') then return new; end if;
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
