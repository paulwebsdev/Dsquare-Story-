alter table public.support_tickets
  add column if not exists admin_reply text not null default '';

drop policy if exists "Public can view active ad campaigns" on public.ad_campaigns;
create policy "Public can view active ad campaigns"
on public.ad_campaigns
for select
to anon, authenticated
using (
  status = 'active'
  and (starts_at is null or starts_at <= now())
  and (ends_at is null or ends_at > now())
);

comment on column public.support_tickets.admin_reply is 'Latest response visible to the ticket owner; internal notes remain private.';
