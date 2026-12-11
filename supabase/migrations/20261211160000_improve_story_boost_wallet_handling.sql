-- Make story boosts initialize a missing wallet safely and return a useful
-- insufficient-balance message. Boosts continue to spend existing D-Coins only.
create or replace function private.boost_own_story_internal(p_story_id uuid, p_package text)
returns public.story_boosts
language plpgsql
security definer
set search_path to ''
as $function$
declare
 v_user uuid := auth.uid();
 v_story public.stories%rowtype;
 v_cost bigint;
 v_days integer;
 v_wallet public.dcoin_wallets%rowtype;
 v_boost public.story_boosts%rowtype;
begin
 if v_user is null then raise exception 'Sign in to boost a story.'; end if;
 if not exists(select 1 from public.monetization_config where id=1 and dcoins_enabled=true) then
  raise exception 'Story boosting is not available yet. D-Coin spending is currently disabled.';
 end if;
 select * into v_story from public.stories where id=p_story_id and author_id=v_user and status='published' for share;
 if not found then raise exception 'You can only boost your own published story.'; end if;
 case p_package
  when 'starter' then v_cost:=50; v_days:=1;
  when 'standard' then v_cost:=120; v_days:=3;
  when 'popular' then v_cost:=250; v_days:=7;
  when 'premium' then v_cost:=450; v_days:=14;
  else raise exception 'Choose a valid boost package.';
 end case;
 insert into public.dcoin_wallets(user_id) values(v_user) on conflict(user_id) do nothing;
 select * into v_wallet from public.dcoin_wallets where user_id=v_user for update;
 if not found then raise exception 'Your D-Coin wallet could not be initialized. Please try again.'; end if;
 if v_wallet.balance < v_cost then
  raise exception 'Not enough D-Coins. This boost costs % D-Coins and your balance is % D-Coins. Buy or earn more D-Coins in your wallet.',v_cost,v_wallet.balance;
 end if;
 update public.dcoin_wallets
 set balance=balance-v_cost,lifetime_spent=lifetime_spent+v_cost,updated_at=now()
 where user_id=v_user returning * into v_wallet;
 insert into public.story_boosts(story_id,creator_id,package_code,duration_days,cost_coins,ends_at)
 values(p_story_id,v_user,p_package,v_days,v_cost,now()+make_interval(days=>v_days))
 returning * into v_boost;
 insert into public.dcoin_transactions(user_id,amount,balance_after,transaction_type,description,reference_type,reference_id,idempotency_key)
 values(v_user,-v_cost,v_wallet.balance,'story_boost','Boosted story: '||left(v_story.title,120),'story_boost',v_boost.id::text,'story-boost:'||v_boost.id::text);
 return v_boost;
end;
$function$;
revoke all on function private.boost_own_story_internal(uuid,text) from public,anon;
grant execute on function private.boost_own_story_internal(uuid,text) to authenticated;
