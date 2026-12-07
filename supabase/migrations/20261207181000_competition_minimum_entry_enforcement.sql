-- Enforce minimum participation at the database boundary, not only in the admin UI.
create or replace function private.enforce_competition_minimum_entries()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare v_entries integer;
begin
 if old.status='open' and new.status='closed' then
  select count(*)::integer into v_entries
  from public.competition_entries e
  where e.competition_id=new.id and e.status='submitted';
  if v_entries < new.minimum_entries then
   raise exception 'Competition has % of % required participants. Extend registration or cancel it before closing.',v_entries,new.minimum_entries
    using errcode='23514';
  end if;
 end if;
 return new;
end;
$$;
revoke all on function private.enforce_competition_minimum_entries() from public,anon,authenticated;
drop trigger if exists enforce_competition_minimum_entries on public.creator_competitions;
create trigger enforce_competition_minimum_entries
before update of status on public.creator_competitions
for each row execute function private.enforce_competition_minimum_entries();
