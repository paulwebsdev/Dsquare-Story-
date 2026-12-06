do $$
declare v_sql text;
begin
 v_sql:=pg_get_functiondef('public.boost_own_story(uuid,text)'::regprocedure);
 v_sql:=replace(v_sql,'FUNCTION public.boost_own_story','FUNCTION private.boost_own_story_internal');
 v_sql:=replace(v_sql,'RETURNS story_boosts','RETURNS public.story_boosts');
 execute v_sql;

 v_sql:=pg_get_functiondef('public.send_creator_gift(uuid,uuid,bigint,text)'::regprocedure);
 v_sql:=replace(v_sql,'FUNCTION public.send_creator_gift','FUNCTION private.send_creator_gift_internal');
 execute v_sql;

 v_sql:=pg_get_functiondef('public.unlock_premium_chapter(uuid)'::regprocedure);
 v_sql:=replace(v_sql,'FUNCTION public.unlock_premium_chapter','FUNCTION private.unlock_premium_chapter_internal');
 execute v_sql;
end $$;

revoke all on function public.boost_own_story(uuid,text) from public;
revoke all on function public.send_creator_gift(uuid,uuid,bigint,text) from public;
revoke all on function public.unlock_premium_chapter(uuid) from public;

create or replace function public.boost_own_story(p_story_id uuid,p_package text)
returns public.story_boosts language sql security invoker set search_path=''
as $$ select private.boost_own_story_internal(p_story_id,p_package); $$;
create or replace function public.send_creator_gift(p_creator_id uuid,p_story_id uuid,p_amount bigint,p_message text default '')
returns jsonb language sql security invoker set search_path=''
as $$ select private.send_creator_gift_internal(p_creator_id,p_story_id,p_amount,p_message); $$;
create or replace function public.unlock_premium_chapter(p_chapter_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private.unlock_premium_chapter_internal(p_chapter_id); $$;

grant usage on schema private to authenticated;
grant execute on function private.boost_own_story_internal(uuid,text) to authenticated;
grant execute on function private.send_creator_gift_internal(uuid,uuid,bigint,text) to authenticated;
grant execute on function private.unlock_premium_chapter_internal(uuid) to authenticated;
revoke all on function private.boost_own_story_internal(uuid,text) from public,anon;
revoke all on function private.send_creator_gift_internal(uuid,uuid,bigint,text) from public,anon;
revoke all on function private.unlock_premium_chapter_internal(uuid) from public,anon;
grant execute on function public.boost_own_story(uuid,text) to authenticated;
grant execute on function public.send_creator_gift(uuid,uuid,bigint,text) to authenticated;
grant execute on function public.unlock_premium_chapter(uuid) to authenticated;
