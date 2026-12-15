create table if not exists public.member_activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  summary text not null,
  entity_type text,
  entity_id uuid,
  entity_title text,
  entity_path text,
  occurred_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb
);
create index if not exists member_activity_events_user_time_idx on public.member_activity_events(user_id, occurred_at desc);
alter table public.member_activity_events enable row level security;
revoke all on public.member_activity_events from anon, authenticated;
grant all on public.member_activity_events to service_role;

create or replace function private.capture_member_activity()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  r jsonb;
  old_r jsonb;
  actor_id uuid;
  target_id uuid;
  story_id_value uuid;
  story_slug_value text;
  story_title_value text;
  chapter_number_value integer;
  chapter_title_value text;
  event_kind text;
  event_summary text;
  entity_kind text;
  entity_id_value uuid;
  entity_title_value text;
  entity_path_value text;
  metadata_value jsonb := '{}'::jsonb;
begin
  r := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  if tg_op = 'UPDATE' then old_r := to_jsonb(old); end if;

  if tg_table_name = 'stories' then
    if coalesce(r->>'status','') <> 'published' or (tg_op = 'UPDATE' and coalesce(old_r->>'status','') = 'published') then return coalesce(new,old); end if;
    actor_id := nullif(r->>'author_id','')::uuid;
    story_id_value := nullif(r->>'id','')::uuid;
    story_slug_value := r->>'slug'; story_title_value := r->>'title';
    event_kind := 'story_published'; event_summary := 'Published the story "'||coalesce(story_title_value,'Untitled story')||'"';
    entity_kind := 'story'; entity_id_value := story_id_value; entity_title_value := story_title_value;
    entity_path_value := case when story_slug_value is not null then '/story/'||story_slug_value else null end;

  elsif tg_table_name = 'chapters' then
    if coalesce((r->>'is_published')::boolean,false) is not true or (tg_op = 'UPDATE' and coalesce((old_r->>'is_published')::boolean,false) is true) then return coalesce(new,old); end if;
    story_id_value := nullif(r->>'story_id','')::uuid;
    select s.author_id,s.slug,s.title into actor_id,story_slug_value,story_title_value from public.stories s where s.id=story_id_value;
    chapter_number_value := nullif(r->>'chapter_number','')::integer; chapter_title_value := r->>'title';
    event_kind := 'chapter_published'; event_summary := 'Published chapter '||coalesce(chapter_number_value::text,'')||' "'||coalesce(chapter_title_value,'Untitled chapter')||'" in "'||coalesce(story_title_value,'a story')||'"';
    entity_kind := 'chapter'; entity_id_value := nullif(r->>'id','')::uuid; entity_title_value := chapter_title_value;
    entity_path_value := case when story_slug_value is not null and chapter_number_value is not null then '/story/'||story_slug_value||'/chapter/'||chapter_number_value else null end;

  elsif tg_table_name = 'story_likes' then
    actor_id := nullif(r->>'user_id','')::uuid; story_id_value := nullif(r->>'story_id','')::uuid;
    select s.slug,s.title into story_slug_value,story_title_value from public.stories s where s.id=story_id_value;
    event_kind := 'story_liked'; event_summary := 'Liked the story "'||coalesce(story_title_value,'a story')||'"';
    entity_kind := 'story'; entity_id_value := story_id_value; entity_title_value := story_title_value;
    entity_path_value := case when story_slug_value is not null then '/story/'||story_slug_value else null end;

  elsif tg_table_name = 'comments' then
    actor_id := nullif(r->>'author_id','')::uuid; story_id_value := nullif(r->>'story_id','')::uuid;
    select s.slug,s.title into story_slug_value,story_title_value from public.stories s where s.id=story_id_value;
    event_kind := case when r->>'parent_id' is null then 'story_comment' else 'story_reply' end;
    event_summary := case when r->>'parent_id' is null then 'Commented on "' else 'Replied in "' end||coalesce(story_title_value,'a story')||'"';
    entity_kind := 'story'; entity_id_value := story_id_value; entity_title_value := story_title_value;
    entity_path_value := case when story_slug_value is not null then '/story/'||story_slug_value else null end;

  elsif tg_table_name = 'follows' then
    actor_id := nullif(r->>'follower_id','')::uuid; target_id := nullif(r->>'following_id','')::uuid;
    select coalesce(p.display_name,p.username,'a writer'),p.username into entity_title_value,story_slug_value from public.profiles p where p.id=target_id;
    event_kind := 'user_followed'; event_summary := 'Followed @'||coalesce(story_slug_value,'a member');
    entity_kind := 'profile'; entity_id_value := target_id;
    entity_path_value := case when story_slug_value is not null then '/writer/'||story_slug_value else null end;

  elsif tg_table_name in ('chapter_likes','chapter_comments') then
    actor_id := nullif(r->>'user_id','')::uuid; story_slug_value := r->>'story_slug';
    select s.id,s.title into story_id_value,story_title_value from public.stories s where s.slug=story_slug_value limit 1;
    chapter_number_value := nullif(r->>'chapter_number','')::integer;
    if tg_table_name='chapter_likes' then
      event_kind := 'chapter_liked'; event_summary := 'Liked chapter '||coalesce(chapter_number_value::text,'')||' of "'||coalesce(story_title_value,'a story')||'"';
    else
      event_kind := case when r->>'parent_id' is null then 'chapter_comment' else 'chapter_reply' end;
      event_summary := case when r->>'parent_id' is null then 'Commented on chapter ' else 'Replied in chapter ' end||coalesce(chapter_number_value::text,'')||' of "'||coalesce(story_title_value,'a story')||'"';
    end if;
    entity_kind := 'chapter'; entity_id_value := story_id_value; entity_title_value := story_title_value;
    entity_path_value := case when story_slug_value is not null and chapter_number_value is not null then '/story/'||story_slug_value||'/chapter/'||chapter_number_value else null end;

  elsif tg_table_name = 'story_reviews' then
    actor_id := nullif(r->>'user_id','')::uuid; story_id_value := nullif(r->>'story_id','')::uuid;
    select s.slug,s.title into story_slug_value,story_title_value from public.stories s where s.id=story_id_value;
    event_kind := 'story_reviewed'; event_summary := 'Rated "'||coalesce(story_title_value,'a story')||'" '||coalesce(r->>'rating','')||'/5';
    entity_kind := 'story'; entity_id_value := story_id_value; entity_title_value := story_title_value;
    entity_path_value := case when story_slug_value is not null then '/story/'||story_slug_value else null end;

  elsif tg_table_name = 'bookmarks' then
    actor_id := nullif(r->>'user_id','')::uuid; story_id_value := nullif(r->>'story_id','')::uuid;
    select s.slug,s.title into story_slug_value,story_title_value from public.stories s where s.id=story_id_value;
    event_kind := 'story_saved'; event_summary := 'Saved "'||coalesce(story_title_value,'a story')||'" to their library';
    entity_kind := 'story'; entity_id_value := story_id_value; entity_title_value := story_title_value;
    entity_path_value := case when story_slug_value is not null then '/story/'||story_slug_value else null end;

  elsif tg_table_name = 'story_boosts' then
    actor_id := nullif(r->>'creator_id','')::uuid; story_id_value := nullif(r->>'story_id','')::uuid;
    select s.slug,s.title into story_slug_value,story_title_value from public.stories s where s.id=story_id_value;
    event_kind := 'story_boosted'; event_summary := 'Boosted "'||coalesce(story_title_value,'a story')||'" with the '||coalesce(r->>'package_code','')||' package';
    entity_kind := 'story'; entity_id_value := story_id_value; entity_title_value := story_title_value;
    entity_path_value := case when story_slug_value is not null then '/story/'||story_slug_value else null end;
    metadata_value := jsonb_build_object('coins_spent',r->>'cost_coins','duration_days',r->>'duration_days');

  elsif tg_table_name = 'reading_history' then
    actor_id := nullif(r->>'user_id','')::uuid; story_id_value := nullif(r->>'story_id','')::uuid;
    select s.slug,s.title into story_slug_value,story_title_value from public.stories s where s.id=story_id_value;
    if tg_op='UPDATE' and coalesce(old_r->>'completed_at','') = coalesce(r->>'completed_at','') then return coalesce(new,old); end if;
    if nullif(r->>'completed_at','') is not null then
      event_kind := 'chapter_completed'; event_summary := 'Finished reading a chapter of "'||coalesce(story_title_value,'a story')||'"';
    else
      event_kind := 'reading_started'; event_summary := 'Started reading "'||coalesce(story_title_value,'a story')||'"';
    end if;
    entity_kind := 'story'; entity_id_value := story_id_value; entity_title_value := story_title_value;
    entity_path_value := case when story_slug_value is not null then '/story/'||story_slug_value else null end;
  else
    return coalesce(new,old);
  end if;

  if actor_id is not null and event_kind is not null then
    insert into public.member_activity_events(user_id,event_type,summary,entity_type,entity_id,entity_title,entity_path,metadata)
    values(actor_id,event_kind,event_summary,entity_kind,entity_id_value,entity_title_value,entity_path_value,metadata_value);
  end if;
  return coalesce(new,old);
end;
$$;
revoke all on function private.capture_member_activity() from public,anon,authenticated;

create trigger member_activity_story_published after insert or update of status on public.stories for each row execute function private.capture_member_activity();
create trigger member_activity_chapter_published after insert or update of is_published on public.chapters for each row execute function private.capture_member_activity();
create trigger member_activity_story_liked after insert on public.story_likes for each row execute function private.capture_member_activity();
create trigger member_activity_story_comment after insert on public.comments for each row execute function private.capture_member_activity();
create trigger member_activity_followed after insert on public.follows for each row execute function private.capture_member_activity();
create trigger member_activity_chapter_liked after insert on public.chapter_likes for each row execute function private.capture_member_activity();
create trigger member_activity_chapter_comment after insert on public.chapter_comments for each row execute function private.capture_member_activity();
create trigger member_activity_story_reviewed after insert on public.story_reviews for each row execute function private.capture_member_activity();
create trigger member_activity_story_saved after insert on public.bookmarks for each row execute function private.capture_member_activity();
create trigger member_activity_story_boosted after insert on public.story_boosts for each row execute function private.capture_member_activity();
create trigger member_activity_reading_history after insert or update of completed_at on public.reading_history for each row execute function private.capture_member_activity();
