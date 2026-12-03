-- Secure, atomic D-Coin chapter unlocks. Monetization flags remain OFF until approved.
alter table public.published_chapter_catalog add column if not exists premium_price_coins integer not null default 0 check (premium_price_coins >= 0);
update public.published_chapter_catalog pc set premium_price_coins=c.premium_price_coins from public.chapters c where c.id=pc.id;
create or replace function private.sync_chapter_catalog() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then delete from public.published_chapter_catalog where id=old.id;return old;end if;
 if new.is_published and exists(select 1 from public.stories s where s.id=new.story_id and s.status='published') then
  insert into public.published_chapter_catalog(id,story_id,chapter_number,title,is_premium,premium_price_coins)
  values(new.id,new.story_id,new.chapter_number,new.title,new.is_premium,new.premium_price_coins)
  on conflict(id) do update set story_id=excluded.story_id,chapter_number=excluded.chapter_number,title=excluded.title,is_premium=excluded.is_premium,premium_price_coins=excluded.premium_price_coins;
 else delete from public.published_chapter_catalog where id=new.id;end if;
 return new;
end; $$;
drop policy if exists "Unlocked premium chapters are readable" on public.chapters;
create policy "Unlocked premium chapters are readable" on public.chapters for select to authenticated
using (is_published and is_premium and exists(select 1 from public.premium_chapter_unlocks u where u.chapter_id=chapters.id and u.user_id=(select auth.uid())) and exists(select 1 from public.stories s where s.id=story_id and s.status='published'));
create or replace function public.unlock_premium_chapter(p_chapter_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_chapter record; v_balance bigint; v_existing uuid; v_tx uuid; v_enabled boolean; v_key text;
begin
 if v_user is null then raise exception 'Sign in to unlock this chapter.' using errcode='28000'; end if;
 select (dcoins_enabled and premium_chapters_enabled) into v_enabled from public.monetization_config where id=1;
 if coalesce(v_enabled,false) is not true then raise exception 'Premium chapter purchases are temporarily unavailable.'; end if;
 select c.id,c.story_id,c.chapter_number,c.is_published,c.is_premium,c.premium_price_coins,s.status,s.author_id into v_chapter
 from public.chapters c join public.stories s on s.id=c.story_id where c.id=p_chapter_id;
 if not found or v_chapter.is_published is not true or v_chapter.status<>'published' or v_chapter.is_premium is not true then raise exception 'This premium chapter is not available.'; end if;
 if v_chapter.author_id=v_user then raise exception 'Writers cannot purchase their own chapters.'; end if;
 select id into v_existing from public.premium_chapter_unlocks where user_id=v_user and chapter_id=p_chapter_id;
 if v_existing is not null then return jsonb_build_object('ok',true,'already_unlocked',true); end if;
 if v_chapter.premium_price_coins<=0 then raise exception 'This chapter has no valid coin price.'; end if;
 select balance into v_balance from public.dcoin_wallets where user_id=v_user for update;
 if not found then raise exception 'Your D-Coin wallet is not ready yet.'; end if;
 if v_balance<v_chapter.premium_price_coins then raise exception 'You do not have enough D-Coins.'; end if;
 v_key:='chapter-unlock:'||v_user::text||':'||p_chapter_id::text;
 update public.dcoin_wallets set balance=balance-v_chapter.premium_price_coins,lifetime_spent=lifetime_spent+v_chapter.premium_price_coins,updated_at=now() where user_id=v_user returning balance into v_balance;
 insert into public.dcoin_transactions(user_id,amount,balance_after,transaction_type,description,reference_type,reference_id,idempotency_key)
 values(v_user,-v_chapter.premium_price_coins,v_balance,'chapter_unlock','Unlocked chapter '||v_chapter.chapter_number,'chapter',p_chapter_id::text,v_key) returning id into v_tx;
 insert into public.premium_chapter_unlocks(user_id,chapter_id,coins_paid,transaction_id) values(v_user,p_chapter_id,v_chapter.premium_price_coins,v_tx);
 return jsonb_build_object('ok',true,'already_unlocked',false,'coins_spent',v_chapter.premium_price_coins,'balance',v_balance);
end; $$;
revoke all on function public.unlock_premium_chapter(uuid) from public,anon;
grant execute on function public.unlock_premium_chapter(uuid) to authenticated;
grant select on public.published_chapter_catalog to anon,authenticated;