-- Phase 12: public profiles, moderation, comment reactions and abuse controls.
create table if not exists public.comment_likes (
 comment_id uuid not null references public.comments(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(comment_id,user_id)
);
create index if not exists comment_likes_user_idx on public.comment_likes(user_id,created_at desc);
alter table public.comment_likes enable row level security;
create policy "Visible comment likes are public" on public.comment_likes for select to anon,authenticated using(exists(select 1 from public.comments c where c.id=comment_id and c.status='visible'));
create policy "Readers like visible comments" on public.comment_likes for insert to authenticated with check((select auth.uid())=user_id and exists(select 1 from public.comments c where c.id=comment_id and c.status='visible'));
create policy "Readers remove own comment likes" on public.comment_likes for delete to authenticated using((select auth.uid())=user_id);
grant select on public.comment_likes to anon,authenticated;
grant insert,delete on public.comment_likes to authenticated;
create or replace function private.is_dsquare_admin() returns boolean language sql stable security invoker set search_path='' as $$ select coalesce((auth.jwt()->'app_metadata'->>'role')='admin',false) $$;
revoke all on function private.is_dsquare_admin() from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.is_dsquare_admin() to authenticated;
create policy "Admins review content reports" on public.content_reports for select to authenticated using(private.is_dsquare_admin());
create policy "Admins update report status" on public.content_reports for update to authenticated using(private.is_dsquare_admin()) with check(private.is_dsquare_admin());
create policy "Admins moderate comments" on public.comments for update to authenticated using(private.is_dsquare_admin()) with check(private.is_dsquare_admin());
grant update(status) on public.content_reports to authenticated;
create table if not exists private.user_action_events(id bigint generated always as identity primary key,user_id uuid not null,action text not null,created_at timestamptz not null default now());
create index if not exists user_action_events_window_idx on private.user_action_events(user_id,action,created_at desc);
alter table private.user_action_events enable row level security;
revoke all on private.user_action_events from public,anon,authenticated;
create or replace function private.enforce_user_action_limit() returns trigger language plpgsql security definer set search_path='' as $$
declare action_name text; window_start timestamptz; max_count integer; recent_count integer; actor_id uuid;
begin
 action_name:=tg_argv[0];
 if tg_table_name='comments' then actor_id:=new.author_id;window_start:=now()-interval '10 minutes';max_count:=8;
 elsif tg_table_name='content_reports' then actor_id:=new.reporter_id;window_start:=now()-interval '1 hour';max_count:=10;
 else return new; end if;
 select count(*) into recent_count from private.user_action_events e where e.user_id=actor_id and e.action=action_name and e.created_at>=window_start;
 if recent_count>=max_count then raise exception 'You are doing that too often. Please wait before trying again.' using errcode='P0001';end if;
 insert into private.user_action_events(user_id,action) values(actor_id,action_name);return new;
end $$;
revoke all on function private.enforce_user_action_limit() from public,anon,authenticated;
drop trigger if exists limit_comment_rate on public.comments;
create trigger limit_comment_rate before insert on public.comments for each row execute function private.enforce_user_action_limit('comment');
drop trigger if exists limit_report_rate on public.content_reports;
create trigger limit_report_rate before insert on public.content_reports for each row execute function private.enforce_user_action_limit('report');
create index if not exists notifications_recipient_cursor_idx on public.notifications(recipient_id,created_at desc,id desc);