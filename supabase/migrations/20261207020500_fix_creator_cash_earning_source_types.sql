alter table public.creator_earnings
  drop constraint if exists creator_earnings_source_type_check;

alter table public.creator_earnings
  add constraint creator_earnings_source_type_check
  check (source_type = any (array[
    'premium_chapter',
    'gift',
    'tip',
    'ad_share',
    'campaign',
    'bonus',
    'adjustment',
    'reversal',
    'reader_gift_cash',
    'premium_chapter_cash',
    'competition_prize',
    'manual_adjustment'
  ]::text[]));

create or replace function public.admin_set_creator_withdrawal_settings(
  p_enabled boolean,
  p_minimum_minor bigint
)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not private.is_dsquare_admin() then
    raise exception 'Administrator access required.';
  end if;
  if p_minimum_minor < 500000 then
    raise exception 'Minimum withdrawal cannot be lower than ₦5,000.';
  end if;

  insert into public.platform_settings(key,value,description,updated_at,updated_by)
  values('withdrawals_enabled',to_jsonb(p_enabled),'Whether creator cash withdrawal requests are enabled',now(),auth.uid())
  on conflict(key) do update set value=excluded.value,updated_at=now(),updated_by=auth.uid();

  insert into public.platform_settings(key,value,description,updated_at,updated_by)
  values('withdrawal_minimum_minor',to_jsonb(p_minimum_minor),'Minimum creator cash withdrawal amount in NGN minor units',now(),auth.uid())
  on conflict(key) do update set value=excluded.value,updated_at=now(),updated_by=auth.uid();

  insert into public.creator_withdrawal_audit(actor_id,action,details)
  values(auth.uid(),'withdrawal_settings_changed',jsonb_build_object(
    'enabled',p_enabled,
    'minimum_minor',p_minimum_minor
  ));

  return true;
end
$function$;

revoke all on function public.admin_set_creator_withdrawal_settings(boolean,bigint) from public, anon;
grant execute on function public.admin_set_creator_withdrawal_settings(boolean,bigint) to authenticated;
