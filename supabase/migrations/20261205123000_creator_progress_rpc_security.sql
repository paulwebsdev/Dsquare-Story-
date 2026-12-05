-- Keep the public RPC wrappers invoker-scoped. The calculation helper remains in
-- the non-exposed private schema and returns the caller-selected data only to wrappers.
alter function public.get_creator_progress() security invoker;
alter function public.get_creator_level_public(uuid) security invoker;

grant usage on schema private to anon, authenticated;
grant execute on function private.creator_progress_for(uuid) to anon, authenticated;
revoke execute on function private.creator_level_for(uuid) from public, anon, authenticated;
