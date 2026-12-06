-- Keep the detailed creator metrics helper private. The public progress RPC
-- is the only authenticated entry point and always binds the lookup to auth.uid().
create or replace function public.get_creator_progress()
returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Sign in to view creator progress.' using errcode = '28000';
  end if;
  return private.creator_progress_for(v_user);
end;
$function$;

revoke all on function private.creator_progress_for(uuid) from public, anon, authenticated;
revoke all on function public.get_creator_progress() from public, anon;
grant execute on function public.get_creator_progress() to authenticated;
