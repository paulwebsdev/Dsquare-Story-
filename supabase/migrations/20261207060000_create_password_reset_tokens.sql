create table if not exists public.password_reset_tokens (
 id uuid primary key default gen_random_uuid(),
 user_id uuid references auth.users(id) on delete cascade,
 request_key text not null,
 token_hash text unique,
 expires_at timestamptz,
 used_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists password_reset_tokens_request_created_idx on public.password_reset_tokens(request_key,created_at desc);
alter table public.password_reset_tokens enable row level security;
revoke all on public.password_reset_tokens from anon,authenticated;
grant all on public.password_reset_tokens to service_role;