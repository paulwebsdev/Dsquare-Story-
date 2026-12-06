create table if not exists private.creator_level_check_queue (
 creator_id uuid primary key references auth.users(id) on delete cascade,
 requested_at timestamptz not null default now()
);
create index if not exists creator_level_check_queue_requested_idx on private.creator_level_check_queue(requested_at);

create or replace function private.creator_level_event()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_creator uuid;
begin
 if tg_table_name='follows' then
  v_creator:=new.following_id;
  if new.follower_id=v_creator then return new; end if;
 elsif tg_table_name='story_likes' then
  select author_id into v_creator from public.stories where id=new.story_id;
  if new.user_id=v_creator then return new; end if;
 elsif tg_table_name='story_views' then
  if new.viewer_id is null then return new; end if;
  select author_id into v_creator from public.stories where id=new.story_id;
  if new.viewer_id=v_creator then return new; end if;
  if v_creator is not null then
   insert into private.creator_level_check_queue(creator_id,requested_at)
   values(v_creator,now())
   on conflict(creator_id) do update set requested_at=excluded.requested_at;
  end if;
  return new;
 elsif tg_table_name='stories' then
  if new.status<>'published' then return new; end if;
  v_creator:=new.author_id;
 end if;
 perform private.maybe_notify_creator_level_up(v_creator);
 return new;
end;
$$;
revoke all on function private.creator_level_event() from public,anon,authenticated;

create or replace function private.process_creator_level_checks()
returns integer language plpgsql security definer set search_path=''
as $$
declare v_creator uuid; v_processed integer:=0;
begin
 for v_creator in
  select creator_id from private.creator_level_check_queue
  order by requested_at
  limit 100
  for update skip locked
 loop
  perform private.maybe_notify_creator_level_up(v_creator);
  delete from private.creator_level_check_queue where creator_id=v_creator;
  v_processed:=v_processed+1;
 end loop;
 return v_processed;
end;
$$;
revoke all on function private.process_creator_level_checks() from public,anon,authenticated;

do $$
declare v_job bigint;
begin
 select jobid into v_job from cron.job where jobname='dsquare-process-creator-level-checks' limit 1;
 if v_job is not null then perform cron.unschedule(v_job); end if;
 perform cron.schedule('dsquare-process-creator-level-checks','* * * * *','select private.process_creator_level_checks();');
end $$;
