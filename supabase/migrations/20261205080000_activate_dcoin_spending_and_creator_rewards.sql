create or replace function public.unlock_premium_chapter(p_chapter_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
 v_user uuid := auth.uid();
 v_chapter record;
 v_balance bigint;
 v_creator_balance bigint;
 v_existing uuid;
 v_tx uuid;
 v_creator_tx uuid;
 v_unlock uuid;
 v_enabled boolean;
 v_key text;
begin
 if v_user is null then raise exception 'Sign in to unlock this chapter.' using errcode='28000'; end if;
 select (dcoins_enabled and premium_chapters_enabled and creator_earnings_enabled)
 into v_enabled from public.monetization_config where id=1;
 if coalesce(v_enabled,false) is not true then raise exception 'Premium chapter purchases are temporarily unavailable.'; end if;
 select c.id,c.story_id,c.chapter_number,c.is_published,c.is_premium,c.premium_price_coins,s.status,s.author_id
 into v_chapter from public.chapters c join public.stories s on s.id=c.story_id where c.id=p_chapter_id;
 if not found or v_chapter.is_published is not true or v_chapter.status <> 'published' or v_chapter.is_premium is not true then raise exception 'This premium chapter is not available.'; end if;
 if v_chapter.author_id=v_user then raise exception 'Writers cannot purchase their own chapters.'; end if;
 if v_chapter.premium_price_coins <= 0 then raise exception 'This chapter has no valid coin price.'; end if;
 select id into v_existing from public.premium_chapter_unlocks where user_id=v_user and chapter_id=p_chapter_id;
 if v_existing is not null then return jsonb_build_object('ok',true,'already_unlocked',true); end if;
 select balance into v_balance from public.dcoin_wallets where user_id=v_user for update;
 if not found then raise exception 'Your D-Coin wallet is not ready yet.'; end if;
 if v_balance < v_chapter.premium_price_coins then raise exception 'You do not have enough D-Coins.'; end if;
 v_key := 'chapter-unlock:'||v_user::text||':'||p_chapter_id::text;
 update public.dcoin_wallets set balance=balance-v_chapter.premium_price_coins,lifetime_spent=lifetime_spent+v_chapter.premium_price_coins,updated_at=now()
 where user_id=v_user returning balance into v_balance;
 insert into public.dcoin_transactions(user_id,amount,balance_after,transaction_type,description,reference_type,reference_id,idempotency_key)
 values(v_user,-v_chapter.premium_price_coins,v_balance,'chapter_unlock','Unlocked chapter '||v_chapter.chapter_number,'chapter',p_chapter_id::text,v_key)
 returning id into v_tx;
 insert into public.premium_chapter_unlocks(user_id,chapter_id,coins_paid,transaction_id)
 values(v_user,p_chapter_id,v_chapter.premium_price_coins,v_tx) returning id into v_unlock;
 insert into public.dcoin_wallets(user_id) values(v_chapter.author_id) on conflict(user_id) do nothing;
 update public.dcoin_wallets set balance=balance+v_chapter.premium_price_coins,lifetime_earned=lifetime_earned+v_chapter.premium_price_coins,updated_at=now()
 where user_id=v_chapter.author_id returning balance into v_creator_balance;
 insert into public.dcoin_transactions(user_id,amount,balance_after,transaction_type,description,reference_type,reference_id,idempotency_key)
 values(v_chapter.author_id,v_chapter.premium_price_coins,v_creator_balance,'chapter_earning','D-Coin reward for premium chapter '||v_chapter.chapter_number,'premium_chapter_unlock',v_unlock::text,v_key||':creator')
 returning id into v_creator_tx;
 return jsonb_build_object('ok',true,'already_unlocked',false,'coins_spent',v_chapter.premium_price_coins,'balance',v_balance,'creator_coins_earned',v_chapter.premium_price_coins,'creator_balance',v_creator_balance);
end;
$function$;
revoke all on function public.boost_own_story(uuid,text) from public, anon;
revoke all on function public.send_creator_gift(uuid,uuid,bigint,text) from public, anon;
revoke all on function public.unlock_premium_chapter(uuid) from public, anon;
grant execute on function public.boost_own_story(uuid,text) to authenticated;
grant execute on function public.send_creator_gift(uuid,uuid,bigint,text) to authenticated;
grant execute on function public.unlock_premium_chapter(uuid) to authenticated;
update public.monetization_config set enabled=true,dcoins_enabled=true,premium_chapters_enabled=true,creator_earnings_enabled=true,withdrawals_enabled=false,
notes='D-Coin purchases, story boosts, reader gifts and premium chapter unlocks are enabled. Creator rewards are paid in D-Coins only. Cash earnings conversion and withdrawals remain disabled pending payout, fraud, legal and accounting safeguards.',updated_at=now()
where id=1;