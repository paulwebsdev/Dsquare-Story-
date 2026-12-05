-- Allow trusted administrators to read platform-wide story analytics.
-- Writers remain restricted to views for their own stories.
drop policy if exists "Admins view all story analytics" on public.story_views;
create policy "Admins view all story analytics"
on public.story_views
for select
to authenticated
using (private.is_dsquare_admin());
