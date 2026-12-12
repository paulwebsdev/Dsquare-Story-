alter table public.content_reports
 add column if not exists reported_user_id uuid references public.profiles(id) on delete cascade;
alter table public.content_reports drop constraint if exists report_target_required;
alter table public.content_reports add constraint report_target_required
 check (story_id is not null or comment_id is not null or reported_user_id is not null);
create index if not exists content_reports_reported_user_idx
 on public.content_reports(reported_user_id,created_at desc)
 where reported_user_id is not null;
