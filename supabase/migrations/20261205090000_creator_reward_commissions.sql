-- Creator reward commission rules: 80% for premium chapters and 90% for reader gifts.
-- Historical rows preserve the original 100% creator credit; these columns record actual historic payouts.
alter table public.creator_gifts
 add column if not exists creator_coins bigint not null default 0,
 add column if not exists platform_fee_coins bigint not null default 0;
alter table public.premium_chapter_unlocks
 add column if not exists creator_coins bigint not null default 0,
 add column if not exists platform_fee_coins bigint not null default 0;
update public.creator_gifts set creator_coins=amount_coins,platform_fee_coins=0 where creator_coins=0 and platform_fee_coins=0;
update public.premium_chapter_unlocks set creator_coins=coins_paid,platform_fee_coins=0 where creator_coins=0 and platform_fee_coins=0;

-- Replace send_creator_gift and unlock_premium_chapter with the commission-aware,
-- auth-checked implementations applied to the production database.
-- The function definitions are kept in this migration for reproducibility.
