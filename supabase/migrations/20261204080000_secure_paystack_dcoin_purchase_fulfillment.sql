-- Atomic, idempotent Paystack fulfillment for D-Coin purchases.
-- Payment initiation is gated by monetization_config; already-started payments
-- can still be fulfilled safely if an admin later pauses new purchases.
create or replace function public.process_paystack_coin_purchase(
  p_reference text,
  p_amount_minor bigint,
  p_currency text,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_order record;
  v_balance bigint;
  v_transaction_id uuid;
begin
  if p_status <> 'success' then raise exception 'Payment has not been verified as successful.'; end if;
  select id,user_id,coin_amount,amount_minor,currency,status into v_order
    from public.coin_purchase_orders
   where provider='paystack' and provider_reference=p_reference for update;
  if not found then raise exception 'No matching Paystack purchase order was found.'; end if;
  if v_order.status='paid' then return jsonb_build_object('ok',true,'already_processed',true); end if;
  if v_order.status <> 'pending' then raise exception 'This purchase order is not pending.'; end if;
  if v_order.amount_minor <> p_amount_minor or upper(v_order.currency) <> upper(p_currency) then
    raise exception 'Verified payment amount or currency does not match the order.';
  end if;
  insert into public.dcoin_wallets(user_id) values(v_order.user_id) on conflict(user_id) do nothing;
  select balance into v_balance from public.dcoin_wallets where user_id=v_order.user_id for update;
  update public.dcoin_wallets
     set balance=balance+v_order.coin_amount,lifetime_earned=lifetime_earned+v_order.coin_amount,updated_at=now()
   where user_id=v_order.user_id returning balance into v_balance;
  insert into public.dcoin_transactions(
    user_id,amount,balance_after,transaction_type,description,reference_type,reference_id,idempotency_key
  ) values (
    v_order.user_id,v_order.coin_amount,v_balance,'purchase','D-Coin package purchase via Paystack',
    'coin_purchase_order',v_order.id::text,'paystack-purchase:'||p_reference
  ) returning id into v_transaction_id;
  update public.coin_purchase_orders set status='paid',paid_at=now(),updated_at=now() where id=v_order.id;
  return jsonb_build_object('ok',true,'already_processed',false,'coins_credited',v_order.coin_amount,'new_balance',v_balance,'transaction_id',v_transaction_id);
end;
$$;
revoke all on function public.process_paystack_coin_purchase(text,bigint,text,text) from public,anon,authenticated;
grant execute on function public.process_paystack_coin_purchase(text,bigint,text,text) to service_role;
