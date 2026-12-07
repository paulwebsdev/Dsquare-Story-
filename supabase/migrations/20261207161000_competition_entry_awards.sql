alter table public.competition_entries drop constraint if exists competition_entries_competition_id_user_id_key;
alter table public.competition_entries add constraint competition_entries_competition_user_category_key unique(competition_id,user_id,category);
alter table public.competition_entries add column if not exists award_position integer check(award_position is null or award_position between 1 and 100);
alter table public.competition_entries add column if not exists prize_amount_minor integer not null default 0 check(prize_amount_minor>=0);
alter table public.competition_entries add column if not exists prize_payment_status text not null default 'not_due' check(prize_payment_status in ('not_due','pending','paid'));
alter table public.competition_entries add column if not exists prize_payment_reference text;