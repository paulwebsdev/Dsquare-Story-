-- DSquare Stories creator levels and earning gates.
-- All creator metrics are computed from platform records; users cannot edit their own level.

create or replace function private.creator_progress_for(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_created_at timestamptz;
  v_stories bigint := 0;
  v_reads bigint := 0;
  v_followers bigint := 0;
  v_likes bigint := 0;
  v_age_days integer := 0;
  v_level integer := 1;
  v_level_name text := 'New Writer';
begin
  if p_user is null then
    raise exception 'A creator account is required.';
  end if;

  select p.created_at into v_created_at
  from public.profiles p
  where p.id = p_user;

  if not found then
    return jsonb_build_object(
      'level', 1, 'level_name', 'New Writer',
      'stats', jsonb_build_object('stories',0,'reads',0,'followers',0,'likes',0,'account_age_days',0),
      'next_level', 2,
      'next_level_name', 'Rising Writer',
      'requirements', jsonb_build_object('stories',3,'reads',500,'followers',50,'likes',100,'account_age_days',30),
      'permissions', jsonb_build_object('receive_gifts',false,'premium_chapters',false,'advertising_rewards',false,'competitions',false,'special_promotions',false)
    );
  end if;

  v_age_days := greatest(0, current_date - v_created_at::date);

  select count(*) into v_stories
  from public.stories s
  where s.author_id = p_user and s.status = 'published';

  select count(*) into v_reads
  from (
    select distinct sv.story_id, sv.viewer_id
    from public.story_views sv
    join public.stories s on s.id = sv.story_id
    where s.author_id = p_user
      and s.status = 'published'
      and sv.viewer_id is not null
      and sv.viewer_id <> p_user
  ) qualified_reads;

  select count(*) into v_followers
  from public.follows f
  where f.following_id = p_user and f.follower_id <> p_user;

  select count(*) into v_likes
  from public.story_likes sl
  join public.stories s on s.id = sl.story_id
  where s.author_id = p_user
    and s.status = 'published'
    and sl.user_id <> p_user;

  if v_stories >= 50 and v_reads >= 100000 and v_followers >= 5000 and v_likes >= 10000 and v_age_days >= 365 then
    v_level := 5;
  elsif v_stories >= 25 and v_reads >= 25000 and v_followers >= 1000 and v_likes >= 2500 and v_age_days >= 180 then
    v_level := 4;
  elsif v_stories >= 10 and v_reads >= 5000 and v_followers >= 250 and v_likes >= 500 and v_age_days >= 100 then
    v_level := 3;
  elsif v_stories >= 3 and v_reads >= 500 and v_followers >= 50 and v_likes >= 100 and v_age_days >= 30 then
    v_level := 2;
  end if;

  v_level_name := case v_level
    when 5 then 'Elite Creator'
    when 4 then 'Featured Creator'
    when 3 then 'Established Writer'
    when 2 then 'Rising Writer'
    else 'New Writer'
  end;

  return jsonb_build_object(
    'level', v_level,
    'level_name', v_level_name,
    'stats', jsonb_build_object(
      'stories', v_stories,
      'reads', v_reads,
      'followers', v_followers,
      'likes', v_likes,
      'account_age_days', v_age_days
    ),
    'next_level', case when v_level < 5 then v_level + 1 else null end,
    'next_level_name', case v_level
      when 1 then 'Rising Writer'
      when 2 then 'Established Writer'
      when 3 then 'Featured Creator'
      when 4 then 'Elite Creator'
      else null
    end,
    'requirements', case v_level
      when 1 then jsonb_build_object('stories',3,'reads',500,'followers',50,'likes',100,'account_age_days',30)
      when 2 then jsonb_build_object('stories',10,'reads',5000,'followers',250,'likes',500,'account_age_days',100)
      when 3 then jsonb_build_object('stories',25,'reads',25000,'followers',1000,'likes',2500,'account_age_days',180)
      when 4 then jsonb_build_object('stories',50,'reads',100000,'followers',5000,'likes',10000,'account_age_days',365)
      else null
    end,
    'permissions', jsonb_build_object(
      'receive_gifts', v_level >= 2,
      'premium_chapters', v_level >= 3,
      'advertising_rewards', v_level >= 4,
      'competitions', v_level >= 3,
      'special_promotions', v_level >= 4,
      'elite_recognition', v_level >= 5
    )
  );
end;
$$;

create or replace function private.creator_level_for(p_user uuid)
returns integer
language sql
security definer
set search_path = ''
as $$
  select coalesce((private.creator_progress_for(p_user)->>'level')::integer, 1);
$$;

revoke all on function private.creator_progress_for(uuid) from public, anon, authenticated;
revoke all on function private.creator_level_for(uuid) from public, anon, authenticated;

create or replace function public.get_creator_progress()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Sign in to view creator progress.' using errcode = '28000';
  end if;
  return private.creator_progress_for(v_user);
end;
$$;

revoke all on function public.get_creator_progress() from public, anon;
grant execute on function public.get_creator_progress() to authenticated;

create or replace function public.send_creator_gift(
  p_creator_id uuid,
  p_story_id uuid,
  p_amount bigint,
  p_message text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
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
 if private.creator_level_for(p_creator_id) < 2 then raise exception 'This creator must reach Rising Writer before receiving D-Coin gifts.'; end if;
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
end;
$function$;

create or replace function public.unlock_premium_chapter(p_chapter_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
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
 if private.creator_level_for(v_chapter.author_id) < 3 then raise exception 'This creator must reach Established Writer before selling premium chapters.'; end if;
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
end;
$function$;
