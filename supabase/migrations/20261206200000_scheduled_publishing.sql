create extension if not exists pg_cron;

alter table public.stories add column if not exists scheduled_publish_at timestamptz;
alter table public.chapters add column if not exists scheduled_publish_at timestamptz;
create index if not exists stories_scheduled_publish_idx on public.stories(scheduled_publish_at) where status='draft' and scheduled_publish_at is not null;
create index if not exists chapters_scheduled_publish_idx on public.chapters(scheduled_publish_at) where is_published=false and scheduled_publish_at is not null;

create or replace function private.publish_scheduled_content()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_stories integer:=0; v_chapters integer:=0;
begin
 update public.stories
 set status='published',published_at=coalesce(published_at,scheduled_publish_at,now()),scheduled_publish_at=null,updated_at=now()
 where status='draft' and scheduled_publish_at is not null and scheduled_publish_at<=now();
 get diagnostics v_stories=row_count;

 update public.chapters c
 set is_published=true,scheduled_publish_at=null,updated_at=now()
 where c.is_published=false and c.scheduled_publish_at is not null and c.scheduled_publish_at<=now()
   and exists(select 1 from public.stories s where s.id=c.story_id and s.status='published');
 get diagnostics v_chapters=row_count;
 return jsonb_build_object('stories_published',v_stories,'chapters_published',v_chapters);
end;
$$;
revoke all on function private.publish_scheduled_content() from public,anon,authenticated;

do $$
declare v_job bigint;
begin
 select jobid into v_job from cron.job where jobname='dsquare-publish-scheduled-content' limit 1;
 if v_job is not null then perform cron.unschedule(v_job); end if;
 perform cron.schedule('dsquare-publish-scheduled-content','* * * * *','select private.publish_scheduled_content();');
end $$;
