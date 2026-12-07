create or replace function public.fulfill_competition_entry_payment(p_reference text,p_amount_minor integer,p_currency text,p_provider_payload jsonb)
returns jsonb language sql security invoker set search_path=''
as $$ select private.fulfill_competition_entry_payment(p_reference,p_amount_minor,p_currency,p_provider_payload); $$;
revoke all on function public.fulfill_competition_entry_payment(text,integer,text,jsonb) from public,anon,authenticated;
grant execute on function public.fulfill_competition_entry_payment(text,integer,text,jsonb) to service_role;
