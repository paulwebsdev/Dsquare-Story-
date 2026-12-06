create table if not exists public.creator_competitions (
 id uuid primary key default gen_random_uuid(),
 title text not null check(char_length(trim(title)) between 3 and 120),
 slug text not null unique check(slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
 description text not null check(char_length(trim(description))>=20),
 rules text not null default '',
 prize_description text not null default '',
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 status text not null default 'draft' check(status in ('draft','open','closed','completed')),
 min_creator_level integer not null default 3 check(min_creator_level between 1 and 5),
 max_entries integer check(max_entries is null or max_entries between 1 and 10000),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(ends_at>starts_at)
);
create index if not exists creator_competitions_status_dates_idx on public.creator_competitions(status,starts_at,ends_at);
create table if not exists public.competition_entries (
 id uuid primary key default gen_random_uuid(),
 competition_id uuid not null references public.creator_competitions(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 story_id uuid not null references public.stories(id) on delete cascade,
 status text not null default 'submitted' check(status in ('submitted','withdrawn','disqualified')),
 votes_count integer not null default 0 check(votes_count>=0),
 submitted_at timestamptz not null default now(),
 unique(competition_id,user_id),
 unique(competition_id,story_id)
);
create index if not exists competition_entries_comp_votes_idx on public.competition_entries(competition_id,votes_count desc,submitted_at);
create index if not exists competition_entries_story_id_idx on public.competition_entries(story_id);
alter table public.creator_competitions enable row level security;
alter table public.competition_entries enable row level security;
drop policy if exists "Public view announced competitions" on public.creator_competitions;
create policy "Public view announced competitions" on public.creator_competitions for select to anon,authenticated using (status<>'draft' or private.is_dsquare_admin());
drop policy if exists "Admins manage creator competitions" on public.creator_competitions;
create policy "Admins manage creator competitions" on public.creator_competitions for all to authenticated using (private.is_dsquare_admin()) with check (private.is_dsquare_admin());
drop policy if exists "Public view announced competition entries" on public.competition_entries;
create policy "Public view announced competition entries" on public.competition_entries for select to anon,authenticated using (
 status='submitted' and exists(select 1 from public.creator_competitions c where c.id=competition_id and c.status<>'draft')
 or user_id=(select auth.uid()) or private.is_dsquare_admin()
);
drop policy if exists "Admins manage competition entries" on public.competition_entries;
create policy "Admins manage competition entries" on public.competition_entries for all to authenticated using (private.is_dsquare_admin()) with check (private.is_dsquare_admin());
grant select on public.creator_competitions,public.competition_entries to anon,authenticated;
grant insert,update,delete on public.creator_competitions,public.competition_entries to authenticated;

create table if not exists private.competition_votes (
 id uuid primary key default gen_random_uuid(),
 competition_id uuid not null references public.creator_competitions(id) on delete cascade,
 entry_id uuid not null references public.competition_entries(id) on delete cascade,
 voter_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 unique(competition_id,voter_id)
);
create index if not exists competition_votes_entry_idx on private.competition_votes(entry_id);

create or replace function private.submit_competition_entry_internal(p_competition_id uuid,p_story_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_comp public.creator_competitions%rowtype; v_count integer; v_entry uuid;
begin
 if v_user is null then raise exception 'Sign in to enter a creator competition.' using errcode='28000'; end if;
 select * into v_comp from public.creator_competitions where id=p_competition_id for update;
 if not found or v_comp.status<>'open' or now()<v_comp.starts_at or now()>v_comp.ends_at then raise exception 'This competition is not accepting entries.'; end if;
 if private.creator_level_for(v_user)<v_comp.min_creator_level then raise exception 'Your creator level is not high enough to enter this competition.'; end if;
 if not exists(select 1 from public.stories where id=p_story_id and author_id=v_user and status='published') then raise exception 'You can only enter your own published story.'; end if;
 select count(*) into v_count from public.competition_entries where competition_id=p_competition_id and status='submitted';
 if v_comp.max_entries is not null and v_count>=v_comp.max_entries then raise exception 'This competition has reached its entry limit.'; end if;
 insert into public.competition_entries(competition_id,user_id,story_id)
 values(p_competition_id,v_user,p_story_id) returning id into v_entry;
 return v_entry;
exception when unique_violation then
 raise exception 'You or this story already has an entry in this competition.';
end;
$$;

create or replace function private.vote_competition_entry_internal(p_entry_id uuid)
returns integer language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_comp uuid; v_owner uuid; v_status text; v_start timestamptz; v_end timestamptz; v_rows integer; v_votes integer;
begin
 if v_user is null then raise exception 'Sign in to vote.' using errcode='28000'; end if;
 select e.competition_id,e.user_id,c.status,c.starts_at,c.ends_at
 into v_comp,v_owner,v_status,v_start,v_end
 from public.competition_entries e join public.creator_competitions c on c.id=e.competition_id
 where e.id=p_entry_id and e.status='submitted' for update of e;
 if not found or v_status<>'open' or now()<v_start or now()>v_end then raise exception 'Voting is not open for this entry.'; end if;
 if v_owner=v_user then raise exception 'You cannot vote for your own entry.'; end if;
 insert into private.competition_votes(competition_id,entry_id,voter_id)
 values(v_comp,p_entry_id,v_user) on conflict(competition_id,voter_id) do nothing;
 get diagnostics v_rows=row_count;
 if v_rows=0 then raise exception 'You have already voted in this competition.'; end if;
 update public.competition_entries set votes_count=votes_count+1 where id=p_entry_id returning votes_count into v_votes;
 return v_votes;
end;
$$;

create or replace function private.withdraw_competition_entry_internal(p_entry_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_comp uuid; v_status text; v_end timestamptz;
begin
 if v_user is null then raise exception 'Sign in to manage your entry.' using errcode='28000'; end if;
 select e.competition_id,c.status,c.ends_at into v_comp,v_status,v_end
 from public.competition_entries e join public.creator_competitions c on c.id=e.competition_id
 where e.id=p_entry_id and e.user_id=v_user and e.status='submitted' for update of e;
 if not found then raise exception 'Entry not found.'; end if;
 if v_status<>'open' or now()>v_end then raise exception 'This entry can no longer be withdrawn.'; end if;
 update public.competition_entries set status='withdrawn' where id=p_entry_id;
 return true;
end;
$$;

revoke all on function private.submit_competition_entry_internal(uuid,uuid) from public,anon;
revoke all on function private.vote_competition_entry_internal(uuid) from public,anon;
revoke all on function private.withdraw_competition_entry_internal(uuid) from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.submit_competition_entry_internal(uuid,uuid) to authenticated;
grant execute on function private.vote_competition_entry_internal(uuid) to authenticated;
grant execute on function private.withdraw_competition_entry_internal(uuid) to authenticated;

create or replace function public.submit_competition_entry(p_competition_id uuid,p_story_id uuid)
returns uuid language sql security invoker set search_path=''
as $$ select private.submit_competition_entry_internal(p_competition_id,p_story_id); $$;
create or replace function public.vote_competition_entry(p_entry_id uuid)
returns integer language sql security invoker set search_path=''
as $$ select private.vote_competition_entry_internal(p_entry_id); $$;
create or replace function public.withdraw_competition_entry(p_entry_id uuid)
returns boolean language sql security invoker set search_path=''
as $$ select private.withdraw_competition_entry_internal(p_entry_id); $$;
grant execute on function public.submit_competition_entry(uuid,uuid) to authenticated;
grant execute on function public.vote_competition_entry(uuid) to authenticated;
grant execute on function public.withdraw_competition_entry(uuid) to authenticated;
