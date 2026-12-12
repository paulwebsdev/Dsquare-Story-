-- Keep Supabase auth helpers init-plan cached instead of re-evaluating them per row.
alter policy "Admins can delete all media assets"
on public.media_assets
using (
  (select auth.uid()) = 'f33ec3d0-bf28-4127-bb3e-c5998f329c56'::uuid
  or (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
);
alter policy "Admins can view all media assets"
on public.media_assets
using (
  (select auth.uid()) = 'f33ec3d0-bf28-4127-bb3e-c5998f329c56'::uuid
  or (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
);
