create index if not exists competition_votes_voter_id_idx on private.competition_votes(voter_id);
create index if not exists competition_entries_user_id_idx on public.competition_entries(user_id);
create index if not exists creator_competitions_created_by_idx on public.creator_competitions(created_by);
