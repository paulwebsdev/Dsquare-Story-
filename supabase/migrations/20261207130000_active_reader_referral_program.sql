-- Active-reader referral programme.
-- Both parties earn D-Coins only after the referred reader completes all four activities.
alter table public.profiles add column if not exists referral_code text;
alter table public.profiles add column if not exists referred_by uuid references auth.users(id) on delete set null;
create unique index if not exists profiles_referral_code_uidx on public.profiles(referral_code) where referral_code is not null;
update public.profiles set referral_code=upper(substr(encode(gen_random_bytes(6),'hex'),1,10)) where referral_code is null;

create table if not exists public.referrals(
 id uuid primary key default gen_random_uuid(),
 referrer_id uuid not null references auth.users(id) on delete cascade,
 referred_user_id uuid not null unique references auth.users(id) on delete cascade,
 referral_code text not null,
 status text not null default 'in_progress' check(status in ('in_progress','qualified','rejected')),
 read_completed boolean not null default false,
 comment_completed boolean not null default false,
 like_completed boolean not null default false,
 share_completed boolean not null default false,
 referrer_reward integer not null default 30,
 referred_reward integer not null default 20,
 qualified_at timestamptz,
 created_at timestamptz not null default now(),
 check(referrer_id<>referred_user_id)
);
create index if not exists referrals_referrer_created_idx on public.referrals(referrer_id,created_at desc);
alter table public.referrals enable row level security;
drop policy if exists "Users can view referrals they participate in" on public.referrals;
create policy "Users can view referrals they participate in" on public.referrals for select to authenticated using((select auth.uid())=referrer_id or (select auth.uid())=referred_user_id);
grant select on public.referrals to authenticated;

create table if not exists public.referral_share_events(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 story_id uuid not null references public.stories(id) on delete cascade,
 created_at timestamptz not null default now(),
 unique(user_id,story_id)
);
alter table public.referral_share_events enable row level security;
drop policy if exists "Users record their own referral share action" on public.referral_share_events;
create policy "Users record their own referral share action" on public.referral_share_events for insert to authenticated with check((select auth.uid())=user_id);
revoke all on public.referral_share_events from anon,public;
grant insert on public.referral_share_events to authenticated;

create or replace function private.evaluate_referral(p_user uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare r public.referrals%rowtype; v_read boolean; v_comment boolean; v_like boolean; v_share boolean; v_balance bigint;
begin
 select * into r from public.referrals where referred_user_id=p_user and status='in_progress' for update;
 if not found then return; end if;
 select exists(select 1 from public.reading_history h where h.user_id=p_user and h.completed_at is not null) into v_read;
 select exists(select 1 from public.comments c where c.author_id=p_user and c.status='visible' and length(btrim(c.body))>=10) into v_comment;
 select exists(select 1 from public.story_likes l where l.user_id=p_user) into v_like;
 select exists(select 1 from public.referral_share_events s where s.user_id=p_user) into v_share;
 update public.referrals set read_completed=v_read,comment_completed=v_comment,like_completed=v_like,share_completed=v_share where id=r.id;
 if v_read and v_comment and v_like and v_share then
  update public.referrals set status='qualified',qualified_at=now() where id=r.id;
  insert into public.dcoin_wallets(user_id) values(r.referrer_id),(r.referred_user_id) on conflict(user_id) do nothing;
  update public.dcoin_wallets set balance=balance+r.referrer_reward,lifetime_earned=lifetime_earned+r.referrer_reward,updated_at=now() where user_id=r.referrer_id returning balance into v_balance;
  insert into public.dcoin_transactions(user_id,amount,balance_after,transaction_type,description,reference_type,reference_id,idempotency_key)
  values(r.referrer_id,r.referrer_reward,v_balance,'reward','Active reader referral reward','referral',r.id::text,'referral-referrer:'||r.id::text) on conflict(idempotency_key) do nothing;
  update public.dcoin_wallets set balance=balance+r.referred_reward,lifetime_earned=lifetime_earned+r.referred_reward,updated_at=now() where user_id=r.referred_user_id returning balance into v_balance;
  insert into public.dcoin_transactions(user_id,amount,balance_after,transaction_type,description,reference_type,reference_id,idempotency_key)
  values(r.referred_user_id,r.referred_reward,v_balance,'reward','Welcome active reader bonus','referral',r.id::text,'referral-reader:'||r.id::text) on conflict(idempotency_key) do nothing;
  insert into public.notifications(recipient_id,type,message,is_read)
  values(r.referrer_id,'reward','Your invited reader completed the DSquare Stories referral challenge. 30 D-Coins have been added to your wallet.',false),
        (r.referred_user_id,'reward','You completed the referral challenge. 20 D-Coins have been added to your wallet.',false);
 end if;
end $$;
revoke all on function private.evaluate_referral(uuid) from public,anon,authenticated;

create or replace function private.track_referral_activity()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_user uuid;
begin
 if tg_table_name='reading_history' then v_user:=new.user_id;
 elsif tg_table_name='comments' then v_user:=new.author_id;
 elsif tg_table_name='story_likes' then v_user:=new.user_id;
 elsif tg_table_name='referral_share_events' then v_user:=new.user_id;
 end if;
 perform private.evaluate_referral(v_user);
 return new;
end $$;
revoke all on function private.track_referral_activity() from public,anon,authenticated;
drop trigger if exists referral_read_progress on public.reading_history;
create trigger referral_read_progress after insert or update of completed_at,progress_percent on public.reading_history for each row execute function private.track_referral_activity();
drop trigger if exists referral_comment on public.comments;
create trigger referral_comment after insert or update of status,body on public.comments for each row execute function private.track_referral_activity();
drop trigger if exists referral_story_like on public.story_likes;
create trigger referral_story_like after insert on public.story_likes for each row execute function private.track_referral_activity();
drop trigger if exists referral_share_action on public.referral_share_events;
create trigger referral_share_action after insert on public.referral_share_events for each row execute function private.track_referral_activity();

-- Keep profile creation intact, then attach referrals only after email confirmation.
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_code text;
begin
 v_code:=upper(substr(encode(gen_random_bytes(6),'hex'),1,10));
 insert into public.profiles(id,display_name,referral_code)
 values(new.id,coalesce(new.raw_user_meta_data->>'display_name',split_part(coalesce(new.email,'reader'),'@',1)),v_code);
 return new;
end $$;

create or replace function private.attach_confirmed_user_referral()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_referrer uuid; v_code text;
begin
 if new.email_confirmed_at is null then return new; end if;
 if tg_op='UPDATE' and old.email_confirmed_at is not null then return new; end if;
 v_code:=upper(nullif(btrim(new.raw_user_meta_data->>'referral_code'),''));
 if v_code is null then return new; end if;
 select id into v_referrer from public.profiles where referral_code=v_code and id<>new.id limit 1;
 if v_referrer is null then return new; end if;
 insert into public.referrals(referrer_id,referred_user_id,referral_code)
 values(v_referrer,new.id,v_code) on conflict(referred_user_id) do nothing;
 update public.profiles set referred_by=v_referrer where id=new.id and referred_by is null;
 return new;
end $$;
revoke all on function private.attach_confirmed_user_referral() from public,anon,authenticated;
drop trigger if exists on_auth_user_referral_confirmed on auth.users;
create trigger on_auth_user_referral_confirmed after insert or update of email_confirmed_at on auth.users for each row execute function private.attach_confirmed_user_referral();

drop policy if exists "Admins review referrals" on public.referrals;
create policy "Admins review referrals" on public.referrals for select to authenticated using(private.is_dsquare_admin());

-- Prevent users from changing referral identity fields from their profile editor.
create or replace function private.prevent_self_writer_privilege_escalation()
returns trigger language plpgsql set search_path=''
as $$
begin
 if auth.uid() is not null and not private.is_dsquare_admin() then
  if new.is_writer is distinct from old.is_writer then
   raise exception 'Only platform administrators can change writer access.' using errcode='42501';
  end if;
  if new.referral_code is distinct from old.referral_code or new.referred_by is distinct from old.referred_by then
   raise exception 'Referral identity fields cannot be changed.' using errcode='42501';
  end if;
 end if;
 return new;
end $$;

-- Register the referral notification type with the platform notification constraint.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check(type = any(array[
 'new_follower','new_comment','new_reply','story_liked','platform_announcement',
 'advertiser_account_status','advertising_campaign_review','advertising_payment_success',
 'advertising_refund_status','advertising_payment_dispute','creator_withdrawal_update',
 'creator_cash_earning','referral_reward'
]::text[]));
