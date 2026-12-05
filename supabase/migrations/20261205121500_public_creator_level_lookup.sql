create or replace function public.get_creator_level_public(p_creator_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_progress jsonb;
begin
  if p_creator_id is null then
    raise exception 'Creator ID is required.';
  end if;
  v_progress := private.creator_progress_for(p_creator_id);
  return jsonb_build_object(
    'level', v_progress->'level',
    'level_name', v_progress->'level_name',
    'can_receive_gifts', coalesce((v_progress->'permissions'->>'receive_gifts')::boolean,false),
    'can_sell_premium', coalesce((v_progress->'permissions'->>'premium_chapters')::boolean,false)
  );
end;
$$;
revoke all on function public.get_creator_level_public(uuid) from public;
grant execute on function public.get_creator_level_public(uuid) to anon, authenticated;
