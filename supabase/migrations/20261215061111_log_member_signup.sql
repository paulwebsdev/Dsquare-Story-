create or replace function private.capture_member_signup()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.member_activity_events(user_id,event_type,summary,entity_type,entity_id,entity_title,entity_path)
  values(new.id,'account_created','Created a DSquare Stories account','profile',new.id,coalesce(new.display_name,new.username,'New member'),case when new.username is not null then '/writer/'||new.username else null end);
  return new;
end;
$$;
revoke all on function private.capture_member_signup() from public,anon,authenticated;
create trigger member_activity_account_created after insert on public.profiles for each row execute function private.capture_member_signup();