-- D-Coin commission policy: 80% to writers for premium chapters; 90% for reader gifts.
alter table public.creator_gifts add column if not exists creator_coins bigint not null default 0, add column if not exists platform_fee_coins bigint not null default 0;
alter table public.premium_chapter_unlocks add column if not exists creator_coins bigint not null default 0, add column if not exists platform_fee_coins bigint not null default 0;
update public.creator_gifts set creator_coins=amount_coins,platform_fee_coins=0 where creator_coins=0 and platform_fee_coins=0;
update public.premium_chapter_unlocks set creator_coins=coins_paid,platform_fee_coins=0 where creator_coins=0 and platform_fee_coins=0;

CREATE OR REPLACE FUNCTION public.send_creator_gift(p_creator_id uuid, p_story_id uuid, p_amount bigint, p_message text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_sender uuid:=auth.uid();
 v_sender_balance bigint;
 v_creator_balance bigint;
 v_creator_coins bigint;
 v_platform_coins bigint;
 v_gift uuid;
 v_key text;
 v_enabled boolean;
begin
 if v_sender is null then raise exception 'Sign in to send a gift.' using errcode='28000'; end if;
 if p_creator_id is null or p_creator_id=v_sender then raise exception 'You cannot send a gift to yourself.'; end if;
 if p_amount not between 1 and 10000 then raise exception 'Choose a gift amount between 1 and 10,000 D-Coins.'; end if;
 if char_length(coalesce(p_message,''))>240 then raise exception 'Gift message is too long.'; end if;
 select (dcoins_enabled and creator_earnings_enabled) into v_enabled from public.monetization_config where id=1;
 if coalesce(v_enabled,false) is not true then raise exception 'D-Coin gifts are not available.'; end if;
 if not exists(select 1 from public.profiles where id=p_creator_id) then raise exception 'Creator not found.'; end if;
 if p_story_id is not null and not exists(select 1 from public.stories where id=p_story_id and author_id=p_creator_id) then raise exception 'That story does not belong to this creator.'; end if;
 perform 1 from public.dcoin_wallets where user_id=least(v_sender,p_creator_id) for update;
 perform 1 from public.dcoin_wallets where user_id=greatest(v_sender,p_creator_id) for update;
 select balance into v_sender_balance from public.dcoin_wallets where user_id=v_sender;
 if v_sender_balance is null then raise exception 'Your D-Coin wallet is not ready yet.'; end if;
 if v_sender_balance<p_amount then raise exception 'Not enough D-Coins in your wallet.'; end if;
 v_creator_coins:=floor(p_amount*0.90)::bigint;
 v_platform_coins:=p_amount-v_creator_coins;
 insert into public.dcoin_wallets(user_id) values(p_creator_id) on conflict(user_id) do nothing;
 update public.dcoin_wallets set balance=balance-p_amount,lifetime_spent=lifetime_spent+p_amount,updated_at=now() where user_id=v_sender returning balance into v_sender_balance;
 update public.dcoin_wallets set balance=balance+v_creator_coins,lifetime_earned=lifetime_earned+v_creator_coins,updated_at=now() where user_id=p_creator_id returning balance into v_creator_balance;
 insert into public.creator_gifts(sender_id,creator_id,story_id,amount_coins,message,creator_coins,platform_fee_coins)
 values(v_sender,p_creator_id,p_story_id,p_amount,coalesce(p_message,''),v_creator_coins,v_platform_coins) returning id into v_gift;
 v_key:='gift:'||v_gift::text;
 insert into public.dcoin_transactions(user_id,amount,balance_after,transaction_type,description,reference_type,reference_id,idempotency_key)
 values(v_sender,-p_amount,v_sender_balance,'gift_sent','Gift sent to a creator','creator_gift',v_gift::text,v_key||':sender');
 insert into public.dcoin_transactions(user_id,amount,balance_after,transaction_type,description,reference_type,reference_id,idempotency_key)
 values(p_creator_id,v_creator_coins,v_creator_balance,'gift_received','90% creator share of reader gift','creator_gift',v_gift::text,v_key||':creator');
 return jsonb_build_object('ok',true,'gift_id',v_gift,'sender_balance',v_sender_balance,'creator_balance',v_creator_balance,'creator_coins',v_creator_coins,'platform_fee_coins',v_platform_coins);
end;$function$
;

CREATE OR REPLACE FUNCTION public.unlock_premium_chapter(p_chapter_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_user uuid:=auth.uid();
 v_chapter record;
 v_reader_balance bigint;
 v_creator_balance bigint;
 v_creator_coins bigint;
 v_platform_coins bigint;
 v_existing uuid;
 v_tx uuid;
 v_unlock uuid;
 v_enabled boolean;
 v_key text;
begin
 if v_user is null then raise exception 'Sign in to unlock this chapter.' using errcode='28000'; end if;
 select (dcoins_enabled and premium_chapters_enabled and creator_earnings_enabled) into v_enabled from public.monetization_config where id=1;
 if coalesce(v_enabled,false) is not true then raise exception 'Premium chapter purchases are temporarily unavailable.'; end if;
 select c.id,c.story_id,c.chapter_number,c.is_published,c.is_premium,c.premium_price_coins,s.status,s.author_id
 into v_chapter from public.chapters c join public.stories s on s.id=c.story_id where c.id=p_chapter_id;
 if not found or v_chapter.is_published is not true or v_chapter.status<>'published' or v_chapter.is_premium is not true then raise exception 'This premium chapter is not available.'; end if;
 if v_chapter.author_id=v_user then raise exception 'Writers cannot purchase their own chapters.'; end if;
 if v_chapter.premium_price_coins<=0 then raise exception 'This chapter has no valid coin price.'; end if;
 select id into v_existing from public.premium_chapter_unlocks where user_id=v_user and chapter_id=p_chapter_id;
 if v_existing is not null then return jsonb_build_object('ok',true,'already_unlocked',true); end if;
 select balance into v_reader_balance from public.dcoin_wallets where user_id=v_user for update;
 if not found then raise exception 'Your D-Coin wallet is not ready yet.'; end if;
 if v_reader_balance<v_chapter.premium_price_coins then raise exception 'You do not have enough D-Coins.'; end if;
 v_creator_coins:=floor(v_chapter.premium_price_coins*0.80)::bigint;
 v_platform_coins:=v_chapter.premium_price_coins-v_creator_coins;
 v_key:='chapter-unlock:'||v_user::text||':'||p_chapter_id::text;
 update public.dcoin_wallets set balance=balance-v_chapter.premium_price_coins,lifetime_spent=lifetime_spent+v_chapter.premium_price_coins,updated_at=now()
 where user_id=v_user returning balance into v_reader_balance;
 insert into public.dcoin_transactions(user_id,amount,balance_after,transaction_type,description,reference_type,reference_id,idempotency_key)
 values(v_user,-v_chapter.premium_price_coins,v_reader_balance,'chapter_unlock','Unlocked chapter '||v_chapter.chapter_number,'chapter',p_chapter_id::text,v_key) returning id into v_tx;
 insert into public.premium_chapter_unlocks(user_id,chapter_id,coins_paid,transaction_id,creator_coins,platform_fee_coins)
 values(v_user,p_chapter_id,v_chapter.premium_price_coins,v_tx,v_creator_coins,v_platform_coins) returning id into v_unlock;
 insert into public.dcoin_wallets(user_id) values(v_chapter.author_id) on conflict(user_id) do nothing;
 update public.dcoin_wallets set balance=balance+v_creator_coins,lifetime_earned=lifetime_earned+v_creator_coins,updated_at=now()
 where user_id=v_chapter.author_id returning balance into v_creator_balance;
 insert into public.dcoin_transactions(user_id,amount,balance_after,transaction_type,description,reference_type,reference_id,idempotency_key)
 values(v_chapter.author_id,v_creator_coins,v_creator_balance,'chapter_earning','80% creator share for premium chapter '||v_chapter.chapter_number,'premium_chapter_unlock',v_unlock::text,v_key||':creator');
 return jsonb_build_object('ok',true,'already_unlocked',false,'coins_spent',v_chapter.premium_price_coins,'balance',v_reader_balance,'creator_coins_earned',v_creator_coins,'platform_fee_coins',v_platform_coins,'creator_balance',v_creator_balance);
end;$function$
;

revoke all on function public.send_creator_gift(uuid,uuid,bigint,text) from public,anon;
revoke all on function public.unlock_premium_chapter(uuid) from public,anon;
grant execute on function public.send_creator_gift(uuid,uuid,bigint,text) to authenticated;
grant execute on function public.unlock_premium_chapter(uuid) to authenticated;
