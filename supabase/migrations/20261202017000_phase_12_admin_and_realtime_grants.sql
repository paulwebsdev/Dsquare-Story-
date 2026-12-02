-- Admin policy function access and realtime notification delivery.
grant usage on schema private to authenticated;
grant update(status) on public.content_reports to authenticated;
create index if not exists notifications_recipient_cursor_idx on public.notifications(recipient_id,created_at desc,id desc);
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='notifications') then
  alter publication supabase_realtime add table public.notifications;
 end if;
end $$;