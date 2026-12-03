-- DSquare Stories monetization foundation.
-- Real-money purchases, coin issuance, premium unlocks, earnings and withdrawals
-- remain disabled until a payment provider and operational safeguards are approved.

create table if not exists public.dcoin_wallets (
  user_id uuid primary key references auth.users(id) on delete restrict,
  balance bigint not null default 0 check (balance >= 0),
  lifetime_earned bigint not null default 0 check (lifetime_earned >= 0),
  lifetime_spent bigint not null default 0 check (lifetime_spent >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dcoin_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  amount bigint not null check (amount <> 0),
  balance_after bigint not null check (balance_after >= 0),
  transaction_type text not null check (transaction_type in ('purchase','chapter_unlock','gift_sent','gift_received','promotion','reward','refund','admin_adjustment','reversal')),
  description text not null default '',
  reference_type text,
  reference_id text,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists dcoin_transactions_user_created_idx on public.dcoin_transactions(user_id, created_at desc);

create table if not exists public.dcoin_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  coin_amount bigint not null check (coin_amount > 0),
  price_minor bigint not null check (price_minor > 0),
  currency text not null default 'NGN' check (currency ~ '^[A-Z]{3}$'),
  bonus_coins bigint not null default 0 check (bonus_coins >= 0),
  is_active boolean not null default false,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.coin_purchase_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  package_id uuid references public.dcoin_packages(id) on delete set null,
  coin_amount bigint not null check (coin_amount > 0),
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  provider text,
  provider_reference text unique,
  idempotency_key text not null unique,
  status text not null default 'pending' check (status in ('pending','paid','failed','cancelled','refunded')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists coin_purchase_orders_user_created_idx on public.coin_purchase_orders(user_id, created_at desc);

create table if not exists public.premium_chapter_unlocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  chapter_id uuid not null references public.chapters(id) on delete restrict,
  coins_paid bigint not null check (coins_paid > 0),
  transaction_id uuid references public.dcoin_transactions(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique(user_id, chapter_id)
);
create index if not exists premium_unlocks_chapter_idx on public.premium_chapter_unlocks(chapter_id);

create table if not exists public.creator_earnings (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete restrict,
  source_type text not null check (source_type in ('premium_chapter','gift','tip','ad_share','campaign','bonus','adjustment','reversal')),
  gross_amount_minor bigint not null default 0 check (gross_amount_minor >= 0),
  platform_fee_minor bigint not null default 0 check (platform_fee_minor >= 0),
  net_amount_minor bigint not null check (net_amount_minor <> 0),
  currency text not null default 'NGN' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'pending' check (status in ('pending','available','paid','reversed','on_hold')),
  reference_type text,
  reference_id text,
  idempotency_key text not null unique,
  available_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists creator_earnings_creator_created_idx on public.creator_earnings(creator_id, created_at desc);

alter table public.chapters add column if not exists premium_price_coins integer not null default 0 check (premium_price_coins >= 0);

alter table public.dcoin_wallets enable row level security;
alter table public.dcoin_transactions enable row level security;
alter table public.dcoin_packages enable row level security;
alter table public.coin_purchase_orders enable row level security;
alter table public.premium_chapter_unlocks enable row level security;
alter table public.creator_earnings enable row level security;

drop policy if exists "Users read own D-Coin wallet" on public.dcoin_wallets;
create policy "Users read own D-Coin wallet" on public.dcoin_wallets for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Admins read all D-Coin wallets" on public.dcoin_wallets;
create policy "Admins read all D-Coin wallets" on public.dcoin_wallets for select to authenticated using ((select private.is_dsquare_admin()));

drop policy if exists "Users read own D-Coin history" on public.dcoin_transactions;
create policy "Users read own D-Coin history" on public.dcoin_transactions for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Admins read all D-Coin history" on public.dcoin_transactions;
create policy "Admins read all D-Coin history" on public.dcoin_transactions for select to authenticated using ((select private.is_dsquare_admin()));

drop policy if exists "Public can view active D-Coin packages" on public.dcoin_packages;
create policy "Public can view active D-Coin packages" on public.dcoin_packages for select to anon, authenticated using (is_active = true);
drop policy if exists "Admins manage D-Coin packages" on public.dcoin_packages;
create policy "Admins manage D-Coin packages" on public.dcoin_packages for all to authenticated using ((select private.is_dsquare_admin())) with check ((select private.is_dsquare_admin()));

drop policy if exists "Users read own coin purchase orders" on public.coin_purchase_orders;
create policy "Users read own coin purchase orders" on public.coin_purchase_orders for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Admins read all coin purchase orders" on public.coin_purchase_orders;
create policy "Admins read all coin purchase orders" on public.coin_purchase_orders for select to authenticated using ((select private.is_dsquare_admin()));

drop policy if exists "Users read own chapter unlocks" on public.premium_chapter_unlocks;
create policy "Users read own chapter unlocks" on public.premium_chapter_unlocks for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Admins read all chapter unlocks" on public.premium_chapter_unlocks;
create policy "Admins read all chapter unlocks" on public.premium_chapter_unlocks for select to authenticated using ((select private.is_dsquare_admin()));

drop policy if exists "Creators read own earnings" on public.creator_earnings;
create policy "Creators read own earnings" on public.creator_earnings for select to authenticated using ((select auth.uid()) = creator_id);
drop policy if exists "Admins read all creator earnings" on public.creator_earnings;
create policy "Admins read all creator earnings" on public.creator_earnings for select to authenticated using ((select private.is_dsquare_admin()));

grant select on public.dcoin_wallets, public.dcoin_transactions, public.coin_purchase_orders, public.premium_chapter_unlocks, public.creator_earnings to authenticated;
grant select on public.dcoin_packages to anon, authenticated;
grant insert, update, delete on public.dcoin_packages to authenticated;
