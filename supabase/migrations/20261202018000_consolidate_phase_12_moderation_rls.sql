drop policy if exists "Admins moderate comments" on public.comments;
drop policy if exists "Authors edit own comments" on public.comments;
create policy "Authors or admins moderate comments" on public.comments for update to authenticated
using((select auth.uid())=author_id or private.is_dsquare_admin())
with check(((select auth.uid())=author_id and status in ('visible','removed')) or private.is_dsquare_admin());
drop policy if exists "Admins review content reports" on public.content_reports;
drop policy if exists "Users view own reports" on public.content_reports;
create policy "Reporters or admins review reports" on public.content_reports for select to authenticated
using((select auth.uid())=reporter_id or private.is_dsquare_admin());