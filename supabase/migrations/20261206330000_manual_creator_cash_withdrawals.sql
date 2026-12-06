-- Manual creator cash wallet, withdrawal workflow, reconciliation and audit trail.
-- D-Coins remain non-withdrawable. Cash is only credited after verified funding/reconciliation.
create table if not exists public.creator_withdrawal_requests (
 id uuid primary key default gen_random_uuid(),
 creator_id uuid not null references auth.users(id) on delete restrict,
 amount_minor bigint not null check(amount_minor >= 500000),
 currency text not null default 'NGN' check(currency='NGN'),
 bank_name text not null,
 account_number text not null check(account_number ~ '^[0-9]{10}$'),
 account_name text not null,
 status text not null default 'pending' check(status in ('pending','approved','processing','paid','rejected','failed')),
 admin_note text,
 payment_reference text,
 requested_at timestamptz not null default now(),
 reviewed_at timestamptz,
 paid_at timestamptz,
 updated_at timestamptz not null default now()
);
create index if not exists creator_withdrawals_creator_created_idx on public.creator_withdrawal_requests(creator_id,requested_at desc);
create index if not exists creator_withdrawals_status_created_idx on public.creator_withdrawal_requests(status,requested_at desc);
create unique index if not exists creator_withdrawal_payment_reference_uidx on public.creator_withdrawal_requests(payment_reference) where payment_reference is not null;
alter table public.creator_withdrawal_requests enable row level security;
drop policy if exists "Creators read own withdrawal requests" on public.creator_withdrawal_requests;
create policy "Creators read own withdrawal requests" on public.creator_withdrawal_requests for select to authenticated using(creator_id=(select auth.uid()) or private.is_dsquare_admin());
grant select on public.creator_withdrawal_requests to authenticated;
grant select,insert,update,delete on public.creator_withdrawal_requests to service_role;

create table if not exists public.creator_withdrawal_audit (
 id uuid primary key default gen_random_uuid(),
 withdrawal_id uuid references public.creator_withdrawal_requests(id) on delete set null,
 actor_id uuid references auth.users(id) on delete set null,
 action text not null,
 old_status text,
 new_status text,
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
alter table public.creator_withdrawal_audit enable row level security;
revoke all on public.creator_withdrawal_audit from anon,authenticated;
grant select,insert on public.creator_withdrawal_audit to service_role;
drop policy if exists "Admins read creator withdrawal audit" on public.creator_withdrawal_audit;
create policy "Admins read creator withdrawal audit" on public.creator_withdrawal_audit for select to authenticated using((select private.is_dsquare_admin()));
grant select on public.creator_withdrawal_audit to authenticated;
create index if not exists creator_withdrawal_audit_request_idx on public.creator_withdrawal_audit(withdrawal_id,created_at desc);

alter table public.creator_earnings add column if not exists settlement_reference text;
create unique index if not exists creator_earnings_idempotency_key_uidx on public.creator_earnings(idempotency_key);
create unique index if not exists creator_earnings_admin_reference_uidx on public.creator_earnings(reference_type,reference_id) where reference_type='admin_reconciled' and reference_id is not null;
create unique index if not exists creator_earnings_coin_reward_reference_uidx on public.creator_earnings(reference_type,reference_id) where reference_type='coin_reward';

insert into public.platform_settings(key,value,description)
values ('withdrawals_enabled','false'::jsonb,'Whether creator cash withdrawal requests are enabled'),
       ('withdrawal_minimum_minor','500000'::jsonb,'Minimum creator cash withdrawal amount in NGN minor units')
on conflict(key) do nothing;

create or replace function public.get_creator_withdrawal_settings()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'enabled',coalesce((select value::text::boolean from public.platform_settings where key='withdrawals_enabled'),false),
  'minimum_minor',coalesce((select value::text::bigint from public.platform_settings where key='withdrawal_minimum_minor'),500000)
 )
$$;
revoke all on function public.get_creator_withdrawal_settings() from public,anon;
grant execute on function public.get_creator_withdrawal_settings() to authenticated;

create or replace function public.get_creator_withdrawal_summary()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_earned bigint; v_reserved bigint; v_paid bigint; v_min bigint; v_enabled boolean;
begin
 if v_user is null then raise exception 'Sign in required.'; end if;
 select coalesce(sum(net_amount_minor),0) into v_earned from public.creator_earnings where creator_id=v_user and status='available' and currency='NGN';
 select coalesce(sum(amount_minor),0) into v_reserved from public.creator_withdrawal_requests where creator_id=v_user and status in ('pending','approved','processing');
 select coalesce(sum(amount_minor),0) into v_paid from public.creator_withdrawal_requests where creator_id=v_user and status='paid';
 select coalesce((value::text)::bigint,500000) into v_min from public.platform_settings where key='withdrawal_minimum_minor';
 select coalesce((value::text)::boolean,false) into v_enabled from public.platform_settings where key='withdrawals_enabled';
 return jsonb_build_object('earned_minor',v_earned,'reserved_minor',v_reserved,'paid_minor',v_paid,'available_minor',greatest(0,v_earned-v_reserved-v_paid),'minimum_minor',coalesce(v_min,500000),'enabled',coalesce(v_enabled,false));
end $$;
revoke all on function public.get_creator_withdrawal_summary() from public,anon;
grant execute on function public.get_creator_withdrawal_summary() to authenticated;

create or replace function public.admin_set_creator_withdrawal_settings(p_enabled boolean,p_minimum_minor bigint)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not private.is_dsquare_admin() then raise exception 'Administrator access required.'; end if;
 if p_minimum_minor<500000 then raise exception 'Minimum withdrawal cannot be lower than ₦5,000.'; end if;
 insert into public.platform_settings(key,value,description,updated_at,updated_by)
 values('withdrawals_enabled',to_jsonb(p_enabled),'Whether creator cash withdrawal requests are enabled',now(),auth.uid())
 on conflict(key) do update set value=excluded.value,updated_at=now(),updated_by=auth.uid();
 insert into public.platform_settings(key,value,description,updated_at,updated_by)
 values('withdrawal_minimum_minor',to_jsonb(p_minimum_minor),'Minimum creator cash withdrawal amount in NGN minor units',now(),auth.uid())
 on conflict(key) do update set value=excluded.value,updated_at=now(),updated_by=auth.uid();
 return true;
end $$;
revoke all on function public.admin_set_creator_withdrawal_settings(boolean,bigint) from public,anon;
grant execute on function public.admin_set_creator_withdrawal_settings(boolean,bigint) to authenticated;

create or replace function public.request_creator_withdrawal(p_amount_minor bigint,p_bank_name text,p_account_number text,p_account_name text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_available bigint; v_reserved bigint; v_paid bigint; v_minimum bigint; v_enabled boolean; v_id uuid;
begin
 if v_user is null then raise exception 'Sign in to request a withdrawal.'; end if;
 select coalesce((value::text)::boolean,false) into v_enabled from public.platform_settings where key='withdrawals_enabled';
 if not coalesce(v_enabled,false) then raise exception 'Creator withdrawals are temporarily closed. Please check again later.'; end if;
 select coalesce((value::text)::bigint,500000) into v_minimum from public.platform_settings where key='withdrawal_minimum_minor';
 if p_amount_minor < coalesce(v_minimum,500000) then raise exception 'Minimum withdrawal is %.', '₦'||to_char(coalesce(v_minimum,500000)::numeric/100,'FM999,999,990.00'); end if;
 if p_bank_name is null or length(btrim(p_bank_name))<2 or p_account_name is null or length(btrim(p_account_name))<2 or p_account_number !~ '^[0-9]{10}$' then raise exception 'Enter a valid bank name, 10-digit account number and account name.'; end if;
 perform 1 from public.profiles where id=v_user for update;
 select coalesce(sum(net_amount_minor),0) into v_available from public.creator_earnings where creator_id=v_user and status='available' and currency='NGN';
 select coalesce(sum(amount_minor),0) into v_reserved from public.creator_withdrawal_requests where creator_id=v_user and status in ('pending','approved','processing');
 select coalesce(sum(amount_minor),0) into v_paid from public.creator_withdrawal_requests where creator_id=v_user and status='paid';
 if p_amount_minor > v_available-v_reserved-v_paid then raise exception 'Your available cash balance is not enough for this withdrawal.'; end if;
 insert into public.creator_withdrawal_requests(creator_id,amount_minor,bank_name,account_number,account_name)
 values(v_user,p_amount_minor,btrim(p_bank_name),p_account_number,btrim(p_account_name)) returning id into v_id;
 insert into public.creator_withdrawal_audit(withdrawal_id,actor_id,action,new_status,details)
 values(v_id,v_user,'request_submitted','pending',jsonb_build_object('amount_minor',p_amount_minor,'bank_name',btrim(p_bank_name)));
 insert into public.notifications(recipient_id,type,message,is_read)
 values(v_user,'creator_withdrawal_update','Your withdrawal request has been submitted and is awaiting review.',false);
 return v_id;
end $$;
revoke all on function public.request_creator_withdrawal(bigint,text,text,text) from public,anon;
grant execute on function public.request_creator_withdrawal(bigint,text,text,text) to authenticated;

create or replace function public.admin_update_creator_withdrawal(p_request_id uuid,p_status text,p_admin_note text default null,p_payment_reference text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_row public.creator_withdrawal_requests%rowtype;
begin
 if not private.is_dsquare_admin() then raise exception 'Administrator access required.'; end if;
 if p_status not in ('approved','processing','paid','rejected','failed') then raise exception 'Invalid withdrawal status.'; end if;
 select * into v_row from public.creator_withdrawal_requests where id=p_request_id for update;
 if not found then raise exception 'Withdrawal request not found.'; end if;
 if v_row.status in ('paid','rejected','failed') then raise exception 'This request is already finalized.'; end if;
 if p_status='paid' and (v_row.status not in ('approved','processing') or coalesce(length(btrim(p_payment_reference)),0)<3) then raise exception 'Approve or process the request and enter a valid transfer reference before marking paid.'; end if;
 if p_status='rejected' and v_row.status not in ('pending','approved','processing') then raise exception 'This request cannot be rejected in its current state.'; end if;
 if p_status='failed' and v_row.status not in ('approved','processing') then raise exception 'Only an approved or processing request can be marked failed.'; end if;
 if p_status='processing' and v_row.status not in ('approved','processing') then raise exception 'Approve the request before processing it.'; end if;
 if p_status='approved' and v_row.status<>'pending' then raise exception 'Only pending requests can be approved.'; end if;
 update public.creator_withdrawal_requests set status=p_status,admin_note=coalesce(p_admin_note,admin_note),
 payment_reference=case when p_status='paid' then btrim(p_payment_reference) else payment_reference end,
 reviewed_at=case when p_status in ('approved','rejected') and reviewed_at is null then now() else reviewed_at end,
 paid_at=case when p_status='paid' then now() else paid_at end,updated_at=now() where id=p_request_id;
 insert into public.creator_withdrawal_audit(withdrawal_id,actor_id,action,old_status,new_status,details)
 values(p_request_id,auth.uid(),'status_changed',v_row.status,p_status,jsonb_build_object('admin_note',p_admin_note,'payment_reference',case when p_status='paid' then p_payment_reference else null end));
 insert into public.notifications(recipient_id,type,message,is_read)
 values(v_row.creator_id,'creator_withdrawal_update',
 case p_status when 'approved' then 'Your withdrawal request has been approved.' when 'processing' then 'Your withdrawal is being processed manually.' when 'paid' then 'Your withdrawal has been marked as paid. Reference: '||btrim(p_payment_reference) when 'rejected' then 'Your withdrawal request was rejected. '||coalesce(p_admin_note,'') when 'failed' then 'Your withdrawal payment failed. The reserved amount is now available again.' else 'Your withdrawal status was updated.' end,false);
 return true;
end $$;
revoke all on function public.admin_update_creator_withdrawal(uuid,text,text,text) from public,anon;
grant execute on function public.admin_update_creator_withdrawal(uuid,text,text,text) to authenticated;

create or replace function public.admin_get_creator_withdrawal_audit(p_limit integer default 100)
returns table(id uuid,withdrawal_id uuid,actor_id uuid,action text,old_status text,new_status text,details jsonb,created_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.is_dsquare_admin() then raise exception 'Administrator access required.'; end if;
 return query select a.id,a.withdrawal_id,a.actor_id,a.action,a.old_status,a.new_status,a.details,a.created_at
 from public.creator_withdrawal_audit a order by a.created_at desc limit greatest(1,least(coalesce(p_limit,100),200));
end $$;
revoke all on function public.admin_get_creator_withdrawal_audit(integer) from public,anon;
grant execute on function public.admin_get_creator_withdrawal_audit(integer) to authenticated;

create or replace function public.admin_list_unreconciled_creator_coin_rewards(p_limit integer default 100)
returns table(reward_id uuid,reward_type text,creator_id uuid,creator_name text,story_title text,coin_amount bigint,creator_coins bigint,platform_fee_coins bigint,created_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.is_dsquare_admin() then raise exception 'Administrator access required.'; end if;
 return query
 select g.id,'reader_gift'::text,g.creator_id,coalesce(p.display_name,p.username,'Creator'),s.title,g.amount_coins,g.creator_coins,g.platform_fee_coins,g.created_at
 from public.creator_gifts g left join public.profiles p on p.id=g.creator_id left join public.stories s on s.id=g.story_id
 where not exists(select 1 from public.creator_earnings e where e.reference_type='coin_reward' and e.reference_id=g.id::text)
 union all
 select u.id,'premium_chapter_sale'::text,s.author_id,coalesce(p.display_name,p.username,'Creator'),s.title,u.coins_paid,u.creator_coins,u.platform_fee_coins,u.created_at
 from public.premium_chapter_unlocks u join public.chapters c on c.id=u.chapter_id join public.stories s on s.id=c.story_id left join public.profiles p on p.id=s.author_id
 where not exists(select 1 from public.creator_earnings e where e.reference_type='coin_reward' and e.reference_id=u.id::text)
 order by 9 desc limit greatest(1,least(coalesce(p_limit,100),200));
end $$;
revoke all on function public.admin_list_unreconciled_creator_coin_rewards(integer) from public,anon;
grant execute on function public.admin_list_unreconciled_creator_coin_rewards(integer) to authenticated;

create or replace function public.admin_reconcile_creator_coin_reward(p_reward_type text,p_reward_id uuid,p_gross_cash_minor bigint,p_platform_fee_minor bigint,p_settlement_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_creator uuid; v_creator_coins bigint; v_id uuid; v_ref text; v_source text; v_net bigint;
begin
 if not private.is_dsquare_admin() then raise exception 'Administrator access required.'; end if;
 if p_reward_type='reader_gift' then
  select creator_id,creator_coins into v_creator,v_creator_coins from public.creator_gifts where id=p_reward_id;
  v_source:='reader_gift_cash';
 elsif p_reward_type='premium_chapter_sale' then
  select s.author_id,u.creator_coins into v_creator,v_creator_coins from public.premium_chapter_unlocks u join public.chapters c on c.id=u.chapter_id join public.stories s on s.id=c.story_id where u.id=p_reward_id;
  v_source:='premium_chapter_cash';
 else raise exception 'Unsupported creator reward type.'; end if;
 if v_creator is null then raise exception 'Creator reward not found.'; end if;
 if p_gross_cash_minor<=0 or p_platform_fee_minor<0 or p_platform_fee_minor>=p_gross_cash_minor then raise exception 'Enter a valid gross cash amount and platform fee.'; end if;
 v_ref:=nullif(btrim(p_settlement_reference),'');
 if v_ref is null then raise exception 'A settlement or reconciliation reference is required.'; end if;
 if exists(select 1 from public.creator_earnings where reference_type='coin_reward' and reference_id=p_reward_id::text) then raise exception 'This creator reward has already been reconciled.'; end if;
 v_net:=p_gross_cash_minor-p_platform_fee_minor;
 insert into public.creator_earnings(creator_id,source_type,gross_amount_minor,platform_fee_minor,net_amount_minor,currency,status,reference_type,reference_id,idempotency_key,available_at,settlement_reference)
 values(v_creator,v_source,p_gross_cash_minor,p_platform_fee_minor,v_net,'NGN','available','coin_reward',p_reward_id::text,'coin-reward-cash:'||p_reward_type||':'||p_reward_id::text,now(),v_ref)
 returning id into v_id;
 insert into public.creator_withdrawal_audit(actor_id,action,details)
 values(auth.uid(),'creator_coin_reward_reconciled',jsonb_build_object('creator_id',v_creator,'reward_type',p_reward_type,'reward_id',p_reward_id,'gross_cash_minor',p_gross_cash_minor,'fee_minor',p_platform_fee_minor,'settlement_reference',v_ref,'creator_reward_coins',v_creator_coins));
 insert into public.notifications(recipient_id,type,message,is_read)
 values(v_creator,'creator_cash_earning','A funded cash earning of ₦'||to_char(v_net::numeric/100,'FM999,999,990.00')||' has been reconciled to your creator wallet.',false);
 return v_id;
end $$;
revoke all on function public.admin_reconcile_creator_coin_reward(text,uuid,bigint,bigint,text) from public,anon;
grant execute on function public.admin_reconcile_creator_coin_reward(text,uuid,bigint,bigint,text) to authenticated;

create or replace function public.admin_record_creator_cash_earning(p_creator_id uuid,p_gross_amount_minor bigint,p_platform_fee_minor bigint,p_source_type text,p_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_net bigint; v_ref text;
begin
 if not private.is_dsquare_admin() then raise exception 'Administrator access required.'; end if;
 if p_gross_amount_minor<=0 or p_platform_fee_minor<0 or p_platform_fee_minor>=p_gross_amount_minor then raise exception 'Enter valid gross amount and platform fee.'; end if;
 if p_source_type not in ('competition_prize','manual_adjustment') then raise exception 'Use the reward reconciliation workflow for gifts and premium chapters.'; end if;
 if not exists(select 1 from public.profiles where id=p_creator_id) then raise exception 'Creator account not found.'; end if;
 v_ref:=nullif(btrim(p_reference),'');
 if v_ref is null then raise exception 'A funding, prize or settlement reference is required.'; end if;
 if exists(select 1 from public.creator_earnings where reference_type='admin_reconciled' and reference_id=v_ref) then raise exception 'This settlement reference has already been credited.'; end if;
 v_net:=p_gross_amount_minor-p_platform_fee_minor;
 insert into public.creator_earnings(creator_id,source_type,gross_amount_minor,platform_fee_minor,net_amount_minor,currency,status,reference_type,reference_id,idempotency_key,available_at,settlement_reference)
 values(p_creator_id,p_source_type,p_gross_amount_minor,p_platform_fee_minor,v_net,'NGN','available','admin_reconciled',v_ref,'admin-credit:'||gen_random_uuid()::text,now(),v_ref)
 returning id into v_id;
 insert into public.creator_withdrawal_audit(actor_id,action,details)
 values(auth.uid(),'creator_cash_earning_credited',jsonb_build_object('creator_id',p_creator_id,'source_type',p_source_type,'gross_minor',p_gross_amount_minor,'fee_minor',p_platform_fee_minor,'settlement_reference',v_ref));
 insert into public.notifications(recipient_id,type,message,is_read)
 values(p_creator_id,'creator_cash_earning','A cash earning of ₦'||to_char(v_net::numeric/100,'FM999,999,990.00')||' has been added to your Creator Cash Wallet.',false);
 return v_id;
end $$;
revoke all on function public.admin_record_creator_cash_earning(uuid,bigint,bigint,text,text) from public,anon;
grant execute on function public.admin_record_creator_cash_earning(uuid,bigint,bigint,text,text) to authenticated;

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check(type in ('new_follower','new_comment','new_reply','story_liked','platform_announcement','advertiser_account_status','advertising_campaign_review','advertising_payment_success','advertising_refund_status','advertising_payment_dispute','creator_withdrawal_update','creator_cash_earning'));
