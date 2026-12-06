create or replace function private.creator_level_event()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_creator uuid;
begin
 if tg_table_name='follows' then
  v_creator:=new.following_id;
  if new.follower_id=v_creator then return new; end if;
 elsif tg_table_name='story_likes' then
  select author_id into v_creator from public.stories where id=new.story_id;
  if new.user_id=v_creator then return new; end if;
 elsif tg_table_name='story_views' then
  if new.viewer_id is null then return new; end if;
  select author_id into v_creator from public.stories where id=new.story_id;
  if new.viewer_id=v_creator then return new; end if;
 elsif tg_table_name='stories' then
  if new.status<>'published' then return new; end if;
  v_creator:=new.author_id;
 end if;
 perform private.maybe_notify_creator_level_up(v_creator);
 return new;
end;
$$;
revoke all on function private.creator_level_event() from public,anon,authenticated;
