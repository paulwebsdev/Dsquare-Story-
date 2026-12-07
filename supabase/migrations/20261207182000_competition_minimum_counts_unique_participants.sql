-- Count unique writers, not story entries, toward minimum participation.
create or replace function private.enforce_competition_minimum_entries()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare v_participants integer;
begin
 if old.status='open' and new.status='closed' then
  select count(distinct e.user_id)::integer into v_participants
  from public.competition_entries e
  where e.competition_id=new.id and e.status='submitted';
  if v_participants < new.minimum_entries then
   raise exception 'Competition has % of % required unique participants. Extend registration or cancel it before closing.',v_participants,new.minimum_entries
    using errcode='23514';
  end if;
 end if;
 return new;
end;
$$;
revoke all on function private.enforce_competition_minimum_entries() from public,anon,authenticated;
