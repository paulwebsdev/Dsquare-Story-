-- DSquare Stories advertising marketplace schema and security.
create table if not exists public.advertiser_accounts (
 id uuid primary key default gen_random_uuid(), user_id uuid not null unique references auth.users(id) on delete cascade,
 business_name text not null, contact_name text, contact_email text, contact_phone text, website_url text, logo_url text,
 business_description text, status text not null default 'pending' check(status in ('pending','approved','rejected','suspended')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.advertising_packages (
 id uuid primary key default gen_random_uuid(), name text not null, description text,
 duration_days integer not null check(duration_days between 1 and 365), price_minor bigint not null check(price_minor>0),
 currency text not null default 'NGN' check(currency='NGN'),
 placement text not null default 'homepage' check(placement in ('homepage','discover','story','category','search','featured')),
 is_featured boolean not null default false, is_active boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.ad_campaigns add column if not exists advertiser_id uuid references public.advertiser_accounts(id) on delete set null,
 add column if not exists package_id uuid references public.advertising_packages(id) on delete set null,
 add column if not exists description text,
 add column if not exists review_status text not null default 'approved' check(review_status in ('pending','approved','rejected')),
 add column if not exists rejection_reason text, add column if not exists price_minor bigint,
 add column if not exists currency text not null default 'NGN',
 add column if not exists paid_at timestamptz,
 add column if not exists payment_status text not null default 'not_required' check(payment_status in ('not_required','pending','paid','failed','refunded')),
 add column if not exists impressions bigint not null default 0, add column if not exists clicks bigint not null default 0,
 add column if not exists updated_at timestamptz not null default now();
alter table public.ad_campaigns drop constraint if exists ad_campaigns_status_check;
alter table public.ad_campaigns add constraint ad_campaigns_status_check check(status in ('draft','scheduled','active','paused','completed','ended'));
create table if not exists public.ad_payments (
 id uuid primary key default gen_random_uuid(), advertiser_id uuid not null references public.advertiser_accounts(id) on delete restrict,
 campaign_id uuid not null references public.ad_campaigns(id) on delete restrict,
 package_id uuid not null references public.advertising_packages(id) on delete restrict,
 provider text not null default 'paystack', provider_reference text not null unique,
 amount_minor bigint not null check(amount_minor>0), currency text not null default 'NGN' check(currency='NGN'),
 status text not null default 'pending' check(status in ('pending','paid','failed','refunded')),
 paid_at timestamptz, provider_transaction_id text, authorization_url text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.ad_payments add column if not exists authorization_url text;
create table if not exists public.ad_events (
 id uuid primary key default gen_random_uuid(), campaign_id uuid not null references public.ad_campaigns(id) on delete cascade,
 event_type text not null check(event_type in ('impression','click')), event_key text not null unique,
 user_id uuid references auth.users(id) on delete set null, ip_hash text, created_at timestamptz not null default now()
);
alter table public.ad_events add column if not exists ip_hash text;
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check(type in ('new_follower','new_comment','new_reply','story_liked','platform_announcement','advertiser_account_status','advertising_campaign_review','advertising_payment_success','advertising_refund_status','advertising_payment_dispute'));
create table if not exists public.ad_invoices (
 id uuid primary key default gen_random_uuid(), payment_id uuid not null unique references public.ad_payments(id) on delete restrict,
 advertiser_id uuid not null references public.advertiser_accounts(id) on delete restrict,
 invoice_number text not null unique, amount_minor bigint not null, currency text not null default 'NGN',
 issued_at timestamptz not null default now(), metadata jsonb not null default '{}'::jsonb
);
create index if not exists advertiser_accounts_user_id_idx on public.advertiser_accounts(user_id);
create index if not exists ad_campaigns_advertiser_id_idx on public.ad_campaigns(advertiser_id);
create index if not exists ad_campaigns_package_id_idx on public.ad_campaigns(package_id);
create index if not exists ad_payments_advertiser_created_idx on public.ad_payments(advertiser_id,created_at desc);
create index if not exists ad_payments_campaign_idx on public.ad_payments(campaign_id);
create unique index if not exists ad_payments_one_pending_per_campaign_idx on public.ad_payments(campaign_id) where status='pending';
create index if not exists ad_events_campaign_created_idx on public.ad_events(campaign_id,created_at desc);
create index if not exists ad_events_type_created_idx on public.ad_events(event_type,created_at desc);
create index if not exists ad_events_ip_hash_created_idx on public.ad_events(ip_hash,created_at desc) where ip_hash is not null;
create index if not exists ad_invoices_advertiser_issued_idx on public.ad_invoices(advertiser_id,issued_at desc);

alter table public.advertiser_accounts enable row level security;
alter table public.advertising_packages enable row level security;
alter table public.ad_payments enable row level security;
alter table public.ad_events enable row level security;
alter table public.ad_invoices enable row level security;
drop policy if exists "Advertisers read own account" on public.advertiser_accounts;
create policy "Advertisers read own account" on public.advertiser_accounts for select to authenticated using(user_id=(select auth.uid()) or private.is_dsquare_admin());
drop policy if exists "Advertisers create own account" on public.advertiser_accounts;
create policy "Advertisers create own account" on public.advertiser_accounts for insert to authenticated with check(user_id=(select auth.uid()) and status='pending');
drop policy if exists "Advertisers update own account" on public.advertiser_accounts;
create policy "Advertisers update own account" on public.advertiser_accounts for update to authenticated using(user_id=(select auth.uid()) and status<>'suspended') with check(user_id=(select auth.uid()));
drop policy if exists "Admins manage advertiser accounts" on public.advertiser_accounts;
create policy "Admins manage advertiser accounts" on public.advertiser_accounts for all to authenticated using(private.is_dsquare_admin()) with check(private.is_dsquare_admin());
drop policy if exists "Public read active advertising packages" on public.advertising_packages;
create policy "Public read active advertising packages" on public.advertising_packages for select to anon,authenticated using(is_active or private.is_dsquare_admin());
drop policy if exists "Admins manage advertising packages" on public.advertising_packages;
create policy "Admins manage advertising packages" on public.advertising_packages for all to authenticated using(private.is_dsquare_admin()) with check(private.is_dsquare_admin());
drop policy if exists "Advertisers read own ad payments" on public.ad_payments;
create policy "Advertisers read own ad payments" on public.ad_payments for select to authenticated using(exists(select 1 from public.advertiser_accounts a where a.id=advertiser_id and a.user_id=(select auth.uid())) or private.is_dsquare_admin());
drop policy if exists "Admins read all ad payments" on public.ad_payments;
create policy "Admins read all ad payments" on public.ad_payments for all to authenticated using(private.is_dsquare_admin()) with check(private.is_dsquare_admin());
drop policy if exists "Admins read ad events" on public.ad_events;
create policy "Admins read ad events" on public.ad_events for select to authenticated using(private.is_dsquare_admin());
drop policy if exists "Advertisers read own ad events" on public.ad_events;
create policy "Advertisers read own ad events" on public.ad_events for select to authenticated using(exists(select 1 from public.ad_campaigns c join public.advertiser_accounts a on a.id=c.advertiser_id where c.id=campaign_id and a.user_id=(select auth.uid())));
drop policy if exists "Advertisers read own invoices" on public.ad_invoices;
create policy "Advertisers read own invoices" on public.ad_invoices for select to authenticated using(exists(select 1 from public.advertiser_accounts a where a.id=advertiser_id and a.user_id=(select auth.uid())) or private.is_dsquare_admin());
drop policy if exists "Advertisers read own campaigns" on public.ad_campaigns;
create policy "Advertisers read own campaigns" on public.ad_campaigns for select to authenticated using(exists(select 1 from public.advertiser_accounts a where a.id=advertiser_id and a.user_id=(select auth.uid())) or private.is_dsquare_admin());
drop policy if exists "Advertisers submit own campaigns" on public.ad_campaigns;
create policy "Advertisers submit own campaigns" on public.ad_campaigns for insert to authenticated with check(exists(select 1 from public.advertiser_accounts a where a.id=advertiser_id and a.user_id=(select auth.uid()) and a.status='approved') and status='draft' and review_status='pending' and payment_status='pending');
drop policy if exists "Advertisers update own unreviewed campaigns" on public.ad_campaigns;
create policy "Advertisers update own unreviewed campaigns" on public.ad_campaigns for update to authenticated using(exists(select 1 from public.advertiser_accounts a where a.id=advertiser_id and a.user_id=(select auth.uid())) and status='draft' and review_status in ('pending','rejected')) with check(exists(select 1 from public.advertiser_accounts a where a.id=advertiser_id and a.user_id=(select auth.uid())) and status='draft' and review_status in ('pending','rejected'));
drop policy if exists "Public can view active ad campaigns" on public.ad_campaigns;
create policy "Public can view active ad campaigns" on public.ad_campaigns for select to anon,authenticated using(status in ('active','scheduled') and review_status='approved' and payment_status in ('paid','not_required') and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now()));

grant select,insert,update on public.advertiser_accounts to authenticated;
grant select on public.advertising_packages to anon,authenticated;
grant insert,update,delete on public.advertising_packages to authenticated;
grant select on public.ad_payments,public.ad_invoices,public.ad_events to authenticated;
grant select,insert,update,delete on public.advertiser_accounts,public.advertising_packages,public.ad_payments,public.ad_events,public.ad_invoices to service_role;
grant select,insert,update,delete on public.ad_campaigns to authenticated,service_role;

create or replace function private.guard_advertiser_and_campaign_changes()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='ad_campaigns' then
  if new.destination_url is not null and left(lower(btrim(new.destination_url)),8)<>'https://' then raise exception 'Advert destination URLs must use HTTPS'; end if;
  if new.image_url is not null and left(lower(btrim(new.image_url)),8)<>'https://' then raise exception 'Advert image URLs must use HTTPS'; end if;
  if new.starts_at is not null and new.ends_at is not null and new.ends_at<=new.starts_at then raise exception 'Campaign end date must be after its start date'; end if;
 end if;
 if pg_trigger_depth()>1 or coalesce(current_setting('request.jwt.claim.role',true),'')='service_role' or private.is_dsquare_admin() then return new; end if;
 if tg_table_name='advertiser_accounts' then
  if tg_op='INSERT' then new.status:='pending'; elsif new.status is distinct from old.status or new.user_id is distinct from old.user_id then raise exception 'Advertiser status and ownership can only be changed by an administrator'; end if;
 elsif tg_table_name='ad_campaigns' then
  if tg_op='INSERT' then new.status:='draft';new.review_status:='pending';new.payment_status:='pending';new.paid_at:=null;new.price_minor:=null;new.impressions:=0;new.clicks:=0;
  else
   if new.package_id is distinct from old.package_id and not exists(select 1 from public.advertising_packages p where p.id=new.package_id and p.is_active) then raise exception 'Choose an active advertising package';end if;
   if new.advertiser_id is distinct from old.advertiser_id or new.status is distinct from old.status or new.payment_status is distinct from old.payment_status or new.paid_at is distinct from old.paid_at or new.price_minor is distinct from old.price_minor or new.impressions is distinct from old.impressions or new.clicks is distinct from old.clicks or new.rejection_reason is distinct from old.rejection_reason or (new.review_status is distinct from old.review_status and not(old.review_status='rejected' and new.review_status='pending')) then raise exception 'Campaign approval, payment and delivery fields are administrator-controlled'; end if;
 end if;
 return new;
end;$$;
revoke all on function private.guard_advertiser_and_campaign_changes() from public,anon,authenticated;
drop trigger if exists guard_advertiser_account_changes on public.advertiser_accounts;
create trigger guard_advertiser_account_changes before insert or update on public.advertiser_accounts for each row execute function private.guard_advertiser_and_campaign_changes();
drop trigger if exists guard_ad_campaign_changes on public.ad_campaigns;
create trigger guard_ad_campaign_changes before insert or update on public.ad_campaigns for each row execute function private.guard_advertiser_and_campaign_changes();

create or replace function private.increment_ad_event_counter()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.event_type='impression' then update public.ad_campaigns set impressions=impressions+1,updated_at=now() where id=new.campaign_id;
 else update public.ad_campaigns set clicks=clicks+1,updated_at=now() where id=new.campaign_id; end if;
 return new;
end;$$;
revoke all on function private.increment_ad_event_counter() from public,anon,authenticated;
drop trigger if exists increment_ad_event_counter on public.ad_events;
create trigger increment_ad_event_counter after insert on public.ad_events for each row execute function private.increment_ad_event_counter();

create or replace function private.notify_advertiser_status_changes()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_user_id uuid;v_message text;v_type text;
begin
 if tg_table_name='advertiser_accounts' then
  if new.status is not distinct from old.status then return new;end if;
  v_user_id:=new.user_id;v_type:='advertiser_account_status';
  v_message:=case new.status when 'approved' then 'Your advertiser account has been approved. You can now submit advertising campaigns.' when 'rejected' then 'Your advertiser account was not approved. Please contact support for details.' when 'suspended' then 'Your advertiser account has been suspended. Please contact support.' else 'Your advertiser account status has changed to '||new.status||'.' end;
 elsif tg_table_name='ad_campaigns' then
  if new.review_status is not distinct from old.review_status then return new;end if;
  select a.user_id into v_user_id from public.advertiser_accounts a where a.id=new.advertiser_id;
  if v_user_id is null then return new;end if;
  v_type:='advertising_campaign_review';
  v_message:=case new.review_status when 'approved' then 'Your campaign "'||new.name||'" has been approved. You can now pay to launch it.' when 'rejected' then 'Your campaign "'||new.name||'" needs changes before it can be approved. '||coalesce(new.rejection_reason,'Please review your advert.') else 'Your campaign review status is now '||new.review_status||'.' end;
 elsif tg_table_name='ad_payments' then
  if new.status is distinct from 'paid' or old.status='paid' then return new;end if;
  select a.user_id into v_user_id from public.advertiser_accounts a where a.id=new.advertiser_id;
  if v_user_id is null then return new;end if;
  v_type:='advertising_payment_success';v_message:='Your advertising payment was successful. Your campaign is now scheduled or active, and your receipt is ready.';
 end if;
 if v_user_id is not null then insert into public.notifications(recipient_id,type,message,is_read) values(v_user_id,v_type,v_message,false);end if;
 return new;
end;$$;
revoke all on function private.notify_advertiser_status_changes() from public,anon,authenticated;
drop trigger if exists notify_advertiser_account_status on public.advertiser_accounts;
create trigger notify_advertiser_account_status after update of status on public.advertiser_accounts for each row execute function private.notify_advertiser_status_changes();
drop trigger if exists notify_advertising_campaign_review on public.ad_campaigns;
create trigger notify_advertising_campaign_review after update of review_status on public.ad_campaigns for each row execute function private.notify_advertiser_status_changes();
drop trigger if exists notify_advertising_payment_success on public.ad_payments;
create trigger notify_advertising_payment_success after update of status on public.ad_payments for each row execute function private.notify_advertiser_status_changes();

create or replace function public.process_advertising_payment(p_reference text,p_amount_minor bigint,p_currency text,p_status text,p_transaction_id text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_payment public.ad_payments%rowtype;v_campaign public.ad_campaigns%rowtype;v_duration integer;v_package_active boolean;v_advertiser_status text;v_start timestamptz;v_end timestamptz;v_invoice_number text;v_campaign_status text;
begin
 if p_status<>'success' then raise exception 'Paystack payment is not successful';end if;
 select * into v_payment from public.ad_payments where provider_reference=p_reference for update;
 if not found then raise exception 'Advertising payment not found';end if;
 if v_payment.amount_minor<>p_amount_minor or v_payment.currency<>p_currency then raise exception 'Payment amount or currency mismatch';end if;
 if v_payment.status='paid' then return jsonb_build_object('ok',true,'already_processed',true);end if;
 if v_payment.status<>'pending' then raise exception 'This advertising payment order is no longer payable';end if;
 select * into v_campaign from public.ad_campaigns where id=v_payment.campaign_id for update;
 if not found or v_campaign.review_status<>'approved' then raise exception 'Campaign is not approved';end if;
 select status into v_advertiser_status from public.advertiser_accounts where id=v_payment.advertiser_id;
 if v_advertiser_status<>'approved' then raise exception 'Advertiser account is not approved';end if;
 select duration_days,is_active into v_duration,v_package_active from public.advertising_packages where id=v_payment.package_id;
 if v_duration is null or v_package_active is not true then raise exception 'Advertising package is unavailable';end if;
 v_start:=case when v_campaign.starts_at is null or v_campaign.starts_at<now() then now() else v_campaign.starts_at end;
 v_end:=coalesce(v_campaign.ends_at,v_start+make_interval(days=>v_duration));
 if v_end<=v_start then raise exception 'Campaign end must be after its start';end if;
 if v_start>now() then v_campaign_status:='scheduled';elsif v_end<=now() then v_campaign_status:='completed';else v_campaign_status:='active';end if;
 update public.ad_payments set status='paid',paid_at=now(),provider_transaction_id=p_transaction_id,updated_at=now() where id=v_payment.id;
 update public.ad_campaigns set payment_status='paid',paid_at=now(),status=v_campaign_status,starts_at=v_start,ends_at=v_end,price_minor=v_payment.amount_minor,currency=v_payment.currency,updated_at=now() where id=v_campaign.id;
 v_invoice_number:='DSQ-AD-'||to_char(now(),'YYYYMMDD')||'-'||upper(substr(replace(v_payment.id::text,'-',''),1,8));
 insert into public.ad_invoices(payment_id,advertiser_id,invoice_number,amount_minor,currency,metadata) values(v_payment.id,v_payment.advertiser_id,v_invoice_number,v_payment.amount_minor,v_payment.currency,jsonb_build_object('campaign_name',v_campaign.name,'placement',v_campaign.placement)) on conflict(payment_id) do nothing;
 return jsonb_build_object('ok',true,'already_processed',false,'invoice_number',v_invoice_number);
end;$$;
revoke all on function public.process_advertising_payment(text,bigint,text,text,text) from public,anon,authenticated;
grant execute on function public.process_advertising_payment(text,bigint,text,text,text) to service_role;

insert into public.advertising_packages(name,description,duration_days,price_minor,currency,placement,is_featured,is_active)
select v.name,v.description,v.days,v.price,'NGN',v.placement,v.featured,false from (values
 ('Starter · 7 days','Basic homepage or Discover campaign',7,500000::bigint,'homepage',false),
 ('Standard · 14 days','Two-week standard campaign',14,900000::bigint,'discover',false),
 ('Business · 30 days','One-month campaign',30,1500000::bigint,'story',false),
 ('Featured · 30 days','Premium featured placement',30,2500000::bigint,'featured',true)
) as v(name,description,days,price,placement,featured)
where not exists(select 1 from public.advertising_packages p where p.name=v.name);

-- Refund and chargeback reconciliation.
create table if not exists public.ad_refunds (
 id uuid primary key default gen_random_uuid(),payment_id uuid not null references public.ad_payments(id) on delete restrict,
 advertiser_id uuid not null references public.advertiser_accounts(id) on delete restrict,provider text not null default 'paystack',
 provider_reference text not null,amount_minor bigint not null check(amount_minor>0),currency text not null default 'NGN',
 status text not null default 'processing' check(status in ('processing','pending','needs_attention','succeeded','failed')),reason text not null,
 provider_refund_id text,provider_response jsonb not null default '{}'::jsonb,requested_by uuid references auth.users(id),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index if not exists ad_refunds_payment_created_idx on public.ad_refunds(payment_id,created_at desc);
create unique index if not exists ad_refunds_one_open_per_payment_idx on public.ad_refunds(payment_id) where status in ('processing','pending','needs_attention');
alter table public.ad_refunds enable row level security;
drop policy if exists "Advertisers read own refunds" on public.ad_refunds;
create policy "Advertisers read own refunds" on public.ad_refunds for select to authenticated using(exists(select 1 from public.advertiser_accounts a where a.id=advertiser_id and a.user_id=(select auth.uid())) or private.is_dsquare_admin());
grant select on public.ad_refunds to authenticated;
revoke insert,update,delete on public.ad_refunds from authenticated;
grant select,insert,update on public.ad_refunds to service_role;

create table if not exists public.ad_payment_disputes (
 id uuid primary key default gen_random_uuid(),payment_id uuid not null references public.ad_payments(id) on delete restrict,
 advertiser_id uuid not null references public.advertiser_accounts(id) on delete restrict,provider_reference text not null,
 provider_dispute_id text,event_type text not null,status text not null default 'open' check(status in ('open','reminded','resolved','closed')),
 resolution text,provider_payload jsonb not null default '{}'::jsonb,created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists ad_payment_disputes_status_created_idx on public.ad_payment_disputes(status,created_at desc);
alter table public.ad_payment_disputes enable row level security;
drop policy if exists "Advertisers read own disputes" on public.ad_payment_disputes;
create policy "Advertisers read own disputes" on public.ad_payment_disputes for select to authenticated using(exists(select 1 from public.advertiser_accounts a where a.id=advertiser_id and a.user_id=(select auth.uid())) or private.is_dsquare_admin());
grant select on public.ad_payment_disputes to authenticated;
revoke insert,update,delete on public.ad_payment_disputes from authenticated;
grant select,insert,update on public.ad_payment_disputes to service_role;

-- Every advertiser creative is a remote HTTPS image URL; no ad-image bucket is used.
create or replace function private.guard_advertiser_and_campaign_changes()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='ad_campaigns' then
  if new.image_url is null or btrim(new.image_url)='' then raise exception 'Every advert must include an image URL';end if;
  if left(lower(btrim(new.image_url)),8)<>'https://' then raise exception 'Advert image URLs must use HTTPS';end if;
  if new.destination_url is not null and left(lower(btrim(new.destination_url)),8)<>'https://' then raise exception 'Advert destination URLs must use HTTPS';end if;
  if new.starts_at is not null and new.ends_at is not null and new.ends_at<=new.starts_at then raise exception 'Campaign end date must be after its start date';end if;
 end if;
 if pg_trigger_depth()>1 or coalesce(current_setting('request.jwt.claim.role',true),'')='service_role' or private.is_dsquare_admin() then return new;end if;
 if tg_table_name='advertiser_accounts' then
  if tg_op='INSERT' then new.status:='pending';elsif new.status is distinct from old.status or new.user_id is distinct from old.user_id then raise exception 'Advertiser status and ownership can only be changed by an administrator';end if;
 elsif tg_table_name='ad_campaigns' then
  if tg_op='INSERT' then new.status:='draft';new.review_status:='pending';new.payment_status:='pending';new.paid_at:=null;new.price_minor:=null;new.impressions:=0;new.clicks:=0;
  else
   if new.package_id is distinct from old.package_id and not exists(select 1 from public.advertising_packages p where p.id=new.package_id and p.is_active) then raise exception 'Choose an active advertising package';end if;
   if new.advertiser_id is distinct from old.advertiser_id or new.status is distinct from old.status or new.payment_status is distinct from old.payment_status or new.paid_at is distinct from old.paid_at or new.price_minor is distinct from old.price_minor or new.impressions is distinct from old.impressions or new.clicks is distinct from old.clicks or new.rejection_reason is distinct from old.rejection_reason or (new.review_status is distinct from old.review_status and not(old.review_status='rejected' and new.review_status='pending')) then raise exception 'Campaign approval, payment and delivery fields are administrator-controlled';end if;
  end if;
 end if;
 return new;
end;$$;

create index if not exists ad_events_user_id_idx on public.ad_events(user_id) where user_id is not null;
create index if not exists ad_payments_package_id_idx on public.ad_payments(package_id);
create index if not exists ad_payment_disputes_advertiser_id_idx on public.ad_payment_disputes(advertiser_id);
create index if not exists ad_payment_disputes_payment_id_idx on public.ad_payment_disputes(payment_id);
create index if not exists ad_refunds_advertiser_id_idx on public.ad_refunds(advertiser_id);
create index if not exists ad_refunds_requested_by_idx on public.ad_refunds(requested_by) where requested_by is not null;
