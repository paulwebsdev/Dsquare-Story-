# Phase 12 — Creator safety and discovery

- Public writer profiles expose published stories only.
- Admin dashboard checks the trusted Supabase Auth `app_metadata.role=admin` claim server-side; never set roles from user-editable metadata or a profile form.
- Database RLS policies independently gate report review and moderation updates using the trusted JWT app_metadata claim.
- Comment likes use a unique (comment_id,user_id) key and ownership policies.
- Postgres rate limits apply to comment creation (8 per 10 minutes per account) and report creation (10 per hour per account). These are account-level abuse controls, not a substitute for IP/device-level edge throttling.
- Notification timeline has a composite cursor index; clients should use keyset pagination ordered by created_at,id.
- Autosave is a convenience only; database ownership policies remain authoritative.
- Analytics are based on authenticated, deduplicated reader events; avoid treating them as audited financial metrics.
- Before enabling admin accounts, set `app_metadata.role=admin` only through trusted Supabase administration. Never expose a client-side role editor.
