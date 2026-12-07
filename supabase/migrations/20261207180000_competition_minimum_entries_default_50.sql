-- New DSquare Stories competitions default to a 50-entry minimum.
-- Admins can choose a different minimum for each competition.
alter table public.creator_competitions alter column minimum_entries set default 50;
