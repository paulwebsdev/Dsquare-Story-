-- Paid DSquare Stories competition system: entry pricing, minimum participation,
-- prize funding, judging, sponsor contributions, complaints and refund tracking.
alter table public.creator_competitions
 add column if not exists cover_image_url text,
 add column if not exists entry_fee_minor integer not null default 55000 check(entry_fee_minor>=0),
 add column if not exists minimum_entries integer not null default 20 check(minimum_entries between 2 and 10000),
 add column if not exists registration_opens_at timestamptz,
 add column if not exists registration_closes_at timestamptz,
 add column if not exists categories text[] not null default array['General']::text[],
 add column if not exists judging_mode text not null default 'judges' check(judging_mode in ('judges','public_vote','combined')),
 add column if not exists public_voting_enabled boolean not null default false,
 add column if not exists first_prize_minor integer not null default 0 check(first_prize_minor>=0),
 add column if not exists second_prize_minor integer not null default 0 check(second_prize_minor>=0),
 add column if not exists third_prize_minor integer not null default 0 check(third_prize_minor>=0),
 add column if not exists prize_funded_minor integer not null default 0 check(prize_funded_minor>=0),
 add column if not exists prize_announced boolean not null default false,
 add column if not exists registration_extended_until timestamptz,
 add column if not exists cancellation_reason text,
 add column if not exists winner_announced_at timestamptz,
 add column if not exists financial_notes text not null default '';
alter table public.competition_entries
 add column if not exists category text not null default 'General',
 add column if not exists is_finalist boolean not null default false,
 add column if not exists disqualification_reason text,
 add column if not exists certificate_code text unique,
 add column if not exists award_position integer check(award_position is null or award_position between 1 and 100),
 add column if not exists prize_amount_minor integer not null default 0 check(prize_amount_minor>=0),
 add column if not exists prize_payment_status text not null default 'not_due' check(prize_payment_status in ('not_due','pending','paid')),
 add column if not exists prize_payment_reference text;
alter table public.competition_entries drop constraint if exists competition_entries_competition_id_user_id_key;
alter table public.competition_entries add constraint competition_entries_competition_user_category_key unique(competition_id,user_id,category);

create table if not exists public.competition_entry_payments (
 id uuid primary key default gen_random_uuid(), competition_id uuid not null references public.creator_competitions(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete cascade, story_id uuid not null references public.stories(id) on delete restrict,
 category text not null default 'General', amount_minor integer not null check(amount_minor>0), currency text not null default 'NGN' check(currency='NGN'),
 provider text not null default 'paystack', provider_reference text not null unique,
 status text not null default 'pending' check(status in ('pending','paid','failed','refunded','refund_pending')),
 entry_id uuid references public.competition_entries(id) on delete set null, provider_payload jsonb not null default '{}'::jsonb,
 paid_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists competition_entry_payments_comp_idx on public.competition_entry_payments(competition_id,status,created_at desc);
create index if not exists competition_entry_payments_user_idx on public.competition_entry_payments(user_id,created_at desc);
alter table public.competition_entry_payments enable row level security;
drop policy if exists "Writers view own competition payments" on public.competition_entry_payments;
create policy "Writers view own competition payments" on public.competition_entry_payments for select to authenticated using(user_id=(select auth.uid()) or private.is_dsquare_admin());
revoke all on public.competition_entry_payments from anon,authenticated;
grant select on public.competition_entry_payments to authenticated;

create table if not exists public.competition_judges (
 id uuid primary key default gen_random_uuid(), competition_id uuid not null references public.creator_competitions(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade, assigned_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(), unique(competition_id,user_id)
);
alter table public.competition_judges enable row level security;
drop policy if exists "Judges see own assignments" on public.competition_judges;
create policy "Judges see own assignments" on public.competition_judges for select to authenticated using(user_id=(select auth.uid()) or private.is_dsquare_admin());
drop policy if exists "Admins manage judges" on public.competition_judges;
create policy "Admins manage judges" on public.competition_judges for all to authenticated using(private.is_dsquare_admin()) with check(private.is_dsquare_admin());
grant select on public.competition_judges to authenticated;

create table if not exists public.competition_judging_scores (
 id uuid primary key default gen_random_uuid(), entry_id uuid not null references public.competition_entries(id) on delete cascade,
 judge_id uuid not null references auth.users(id) on delete cascade,
 originality numeric(5,2) not null check(originality between 0 and 10), storytelling numeric(5,2) not null check(storytelling between 0 and 10),
 language numeric(5,2) not null check(language between 0 and 10), character_development numeric(5,2) not null check(character_development between 0 and 10),
 notes text not null default '', submitted_at timestamptz not null default now(), unique(entry_id,judge_id)
);
alter table public.competition_judging_scores enable row level security;
drop policy if exists "Judges manage assigned scores" on public.competition_judging_scores;
create policy "Judges manage assigned scores" on public.competition_judging_scores for all to authenticated
 using(private.is_dsquare_admin() or exists(select 1 from public.competition_entries e join public.competition_judges j on j.competition_id=e.competition_id where e.id=entry_id and j.user_id=(select auth.uid())))
 with check(private.is_dsquare_admin() or (judge_id=(select auth.uid()) and exists(select 1 from public.competition_entries e join public.competition_judges j on j.competition_id=e.competition_id where e.id=entry_id and j.user_id=(select auth.uid()))));
grant select,insert,update on public.competition_judging_scores to authenticated;

create table if not exists public.competition_sponsors (
 id uuid primary key default gen_random_uuid(), competition_id uuid not null references public.creator_competitions(id) on delete cascade,
 sponsor_name text not null, amount_minor integer not null check(amount_minor>0), currency text not null default 'NGN' check(currency='NGN'),
 status text not null default 'pledged' check(status in ('pledged','received','refunded')), reference text, notes text not null default '',
 received_at timestamptz, created_at timestamptz not null default now()
);
alter table public.competition_sponsors enable row level security;
drop policy if exists "Admins manage competition sponsors" on public.competition_sponsors;
create policy "Admins manage competition sponsors" on public.competition_sponsors for all to authenticated using(private.is_dsquare_admin()) with check(private.is_dsquare_admin());
grant all on public.competition_sponsors to authenticated;

create table if not exists public.competition_refund_requests (
 id uuid primary key default gen_random_uuid(), payment_id uuid not null references public.competition_entry_payments(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete cascade, reason text not null,
 status text not null default 'requested' check(status in ('requested','approved','rejected','processing','paid')),
 admin_note text not null default '', provider_reference text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.competition_refund_requests enable row level security;
drop policy if exists "Writers see own refund requests" on public.competition_refund_requests;
create policy "Writers see own refund requests" on public.competition_refund_requests for select to authenticated using(user_id=(select auth.uid()) or private.is_dsquare_admin());
drop policy if exists "Writers request refunds" on public.competition_refund_requests;
create policy "Writers request refunds" on public.competition_refund_requests for insert to authenticated with check(user_id=(select auth.uid()));
drop policy if exists "Admins manage refund requests" on public.competition_refund_requests;
create policy "Admins manage refund requests" on public.competition_refund_requests for update to authenticated using(private.is_dsquare_admin()) with check(private.is_dsquare_admin());
grant select,insert,update on public.competition_refund_requests to authenticated;

create table if not exists public.competition_complaints (
 id uuid primary key default gen_random_uuid(), competition_id uuid not null references public.creator_competitions(id) on delete cascade,
 entry_id uuid references public.competition_entries(id) on delete set null, user_id uuid not null references auth.users(id) on delete cascade,
 subject text not null, message text not null, status text not null default 'open' check(status in ('open','reviewing','resolved','dismissed')),
 admin_note text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.competition_complaints enable row level security;
drop policy if exists "Writers manage own complaints" on public.competition_complaints;
create policy "Writers manage own complaints" on public.competition_complaints for select to authenticated using(user_id=(select auth.uid()) or private.is_dsquare_admin());
drop policy if exists "Writers submit complaints" on public.competition_complaints;
create policy "Writers submit complaints" on public.competition_complaints for insert to authenticated with check(user_id=(select auth.uid()));
drop policy if exists "Admins update complaints" on public.competition_complaints;
create policy "Admins update complaints" on public.competition_complaints for update to authenticated using(private.is_dsquare_admin()) with check(private.is_dsquare_admin());
grant select,insert,update on public.competition_complaints to authenticated;

create table if not exists public.competition_admin_audit (
 id uuid primary key default gen_random_uuid(), admin_id uuid references auth.users(id), competition_id uuid references public.creator_competitions(id) on delete set null,
 action text not null, details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
alter table public.competition_admin_audit enable row level security;
drop policy if exists "Admins view competition audit" on public.competition_admin_audit;
create policy "Admins view competition audit" on public.competition_admin_audit for select to authenticated using(private.is_dsquare_admin());
revoke all on public.competition_admin_audit from anon,authenticated;
grant select on public.competition_admin_audit to authenticated;
