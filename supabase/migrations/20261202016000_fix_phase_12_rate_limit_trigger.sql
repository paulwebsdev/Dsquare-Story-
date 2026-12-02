-- Correctly branch on trigger table before accessing table-specific NEW fields.
create or replace function private.enforce_user_action_limit() returns trigger
language plpgsql security definer set search_path=''
as $$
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