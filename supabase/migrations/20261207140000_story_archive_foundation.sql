-- Quarterly archive system foundation: archive eligible published stories after 30 days.
-- This migration intentionally does NOT delete story or chapter content.
-- Deletion is enabled only after the GitHub export, checksum verification,
-- reader fallback, and restore-on-edit paths are deployed and tested.
alter table public.stories
  add column if not exists archive_status text not null default 'active',
  add column if not exists archive_path text,
  add column if not exists archive_checksum text,
  add column if not exists archived_at timestamptz,
  add column if not exists archive_last_error text;

alter table public.stories
  drop constraint if exists stories_archive_status_check;
alter table public.stories
  add constraint stories_archive_status_check
  check (archive_status in ('active','pending','archived','restore_pending','error'));

create index if not exists stories_archive_candidates_idx
  on public.stories (published_at)
  where status = 'published' and archive_status = 'active';

create schema if not exists private;

create table if not exists private.story_archive_runs (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  archive_path text,
  checksum text,
  status text not null check (status in ('started','verified','completed','failed','restored')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists story_archive_runs_story_created_idx
  on private.story_archive_runs (story_id, created_at desc);

revoke all on private.story_archive_runs from public, anon, authenticated;
grant all on private.story_archive_runs to service_role;

create or replace function private.protect_story_archive_metadata()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null and (
    new.archive_status is distinct from old.archive_status or
    new.archive_path is distinct from old.archive_path or
    new.archive_checksum is distinct from old.archive_checksum or
    new.archived_at is distinct from old.archived_at or
    new.archive_last_error is distinct from old.archive_last_error
  ) then
    raise exception 'Archive metadata is managed by DSquare Stories';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_story_archive_metadata on public.stories;
create trigger protect_story_archive_metadata
before update on public.stories
for each row execute function private.protect_story_archive_metadata();
