-- Supporting indexes for foreign-key lookups identified by the Supabase database linter.
-- These indexes were created concurrently on the live database before this migration
-- was committed. IF NOT EXISTS keeps this migration safe to replay.
create index if not exists idx_ad_events_user_id on public.ad_events (user_id);
create index if not exists idx_ad_refunds_requested_by on public.ad_refunds (requested_by);
create index if not exists idx_club_members_user_id on public.club_members (user_id);
create index if not exists idx_club_posts_author_id on public.club_posts (author_id);
create index if not exists idx_competition_admin_audit_admin_id on public.competition_admin_audit (admin_id);
create index if not exists idx_competition_admin_audit_competition_id on public.competition_admin_audit (competition_id);
create index if not exists idx_competition_complaints_competition_id on public.competition_complaints (competition_id);
create index if not exists idx_competition_complaints_entry_id on public.competition_complaints (entry_id);
create index if not exists idx_competition_complaints_user_id on public.competition_complaints (user_id);
create index if not exists idx_competition_entry_payments_entry_id on public.competition_entry_payments (entry_id);
create index if not exists idx_competition_entry_payments_story_id on public.competition_entry_payments (story_id);
create index if not exists idx_competition_judges_assigned_by on public.competition_judges (assigned_by);
create index if not exists idx_competition_judges_user_id on public.competition_judges (user_id);
create index if not exists idx_competition_judging_scores_judge_id on public.competition_judging_scores (judge_id);
create index if not exists idx_competition_refund_requests_user_id on public.competition_refund_requests (user_id);
create index if not exists idx_competition_sponsors_competition_id on public.competition_sponsors (competition_id);
create index if not exists idx_content_reports_reported_user_id on public.content_reports (reported_user_id);
create index if not exists idx_creator_withdrawal_audit_actor_id on public.creator_withdrawal_audit (actor_id);
create index if not exists idx_editorial_author_accounts_created_by on public.editorial_author_accounts (created_by);
create index if not exists idx_profiles_referred_by on public.profiles (referred_by);
create index if not exists idx_referral_share_events_story_id on public.referral_share_events (story_id);
create index if not exists idx_story_clubs_creator_id on public.story_clubs (creator_id);
create index if not exists idx_story_collaborators_invited_by on public.story_collaborators (invited_by);
create index if not exists idx_story_reviews_user_id on public.story_reviews (user_id);
