-- Add covering indexes for foreign keys reported by Supabase's advisor.
create index if not exists featured_content_story_id_fk_idx on public.featured_content (story_id);
create index if not exists support_tickets_user_id_fk_idx on public.support_tickets (user_id);
create index if not exists platform_settings_updated_by_fk_idx on public.platform_settings (updated_by);
create index if not exists admin_audit_logs_admin_id_fk_idx on public.admin_audit_logs (admin_id);
create index if not exists monetization_config_updated_by_fk_idx on public.monetization_config (updated_by);
create index if not exists admin_user_controls_updated_by_fk_idx on public.admin_user_controls (updated_by);
create index if not exists chapter_comments_user_id_fk_idx on public.chapter_comments (user_id);
create index if not exists coin_purchase_orders_package_id_fk_idx on public.coin_purchase_orders (package_id);
create index if not exists premium_chapter_unlocks_transaction_id_fk_idx on public.premium_chapter_unlocks (transaction_id);
create index if not exists creator_gifts_sender_id_fk_idx on public.creator_gifts (sender_id);
create index if not exists creator_gifts_story_id_fk_idx on public.creator_gifts (story_id);
create index if not exists story_boosts_story_id_fk_idx on public.story_boosts (story_id);

-- Remove duplicate admin policies with the same trusted app_metadata role check.
drop policy if exists "Trusted admins manage categories" on public.categories;
drop policy if exists "Trusted admins manage all chapters" on public.chapters;
drop policy if exists "Trusted admins read all profiles" on public.profiles;
drop policy if exists "Trusted admins manage all stories" on public.stories;

-- Evaluate the admin predicate once per statement, not once per row.
alter policy "Admins manage categories" on public.categories
  using ((select private.is_dsquare_admin()))
  with check ((select private.is_dsquare_admin()));
alter policy "Admins manage all chapters" on public.chapters
  using ((select private.is_dsquare_admin()))
  with check ((select private.is_dsquare_admin()));
alter policy "Admins read all profiles" on public.profiles
  using ((select private.is_dsquare_admin()));
alter policy "Admins manage all stories" on public.stories
  using ((select private.is_dsquare_admin()))
  with check ((select private.is_dsquare_admin()));
