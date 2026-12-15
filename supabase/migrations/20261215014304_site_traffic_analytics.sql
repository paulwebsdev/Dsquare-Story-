create table public.site_analytics_sessions (
  session_id uuid primary key,
  visitor_id uuid not null,
  user_id uuid references auth.users(id) on delete set null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  active_seconds integer not null default 0 check (active_seconds >= 0),
  page_views integer not null default 0 check (page_views >= 0),
  current_path text,
  landing_path text,
  referrer text,
  device_type text not null default 'unknown' check (device_type in ('mobile','tablet','desktop','unknown'))
);
create index site_analytics_sessions_last_seen_idx on public.site_analytics_sessions(last_seen_at desc);
create index site_analytics_sessions_visitor_idx on public.site_analytics_sessions(visitor_id,last_seen_at desc);
create index site_analytics_sessions_user_idx on public.site_analytics_sessions(user_id,last_seen_at desc);
create table public.site_analytics_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.site_analytics_sessions(session_id) on delete cascade,
  visitor_id uuid not null,
  user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('page_view','click')),
  event_label text,
  page_path text not null,
  target_path text,
  occurred_at timestamptz not null default now()
);
create index site_analytics_events_occurred_idx on public.site_analytics_events(occurred_at desc);
create index site_analytics_events_session_idx on public.site_analytics_events(session_id,occurred_at desc);
create index site_analytics_events_type_idx on public.site_analytics_events(event_type,occurred_at desc);
alter table public.site_analytics_sessions enable row level security;
alter table public.site_analytics_events enable row level security;
revoke all on public.site_analytics_sessions from anon, authenticated;
revoke all on public.site_analytics_events from anon, authenticated;
grant all on public.site_analytics_sessions to service_role;
grant all on public.site_analytics_events to service_role;