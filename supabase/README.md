# Supabase migration maintenance

## Important: migration history needs a baseline reconciliation

The live Supabase project currently has 105 entries in `supabase_migrations.schema_migrations`, while this repository contains 84 SQL migration files. A number of older database migration versions and names do not match the filename prefixes and names in `supabase/migrations/`, and some recorded database migrations do not have a matching SQL file in the repository.

**Do not run `supabase db push` against production until this mismatch has been reconciled.** The CLI may treat already-applied SQL files as pending and attempt to execute them again. Some historical migrations are not guaranteed to be safe to replay.

The seven migrations added on 2026-12-12 were aligned to their actual recorded database versions:
- `20261212042433_improve_story_boost_wallet_handling.sql`
- `20261212042435_allow_story_boost_and_chapter_earning_transactions.sql`
- `20261212042436_personalize_notification_messages.sql`
- `20261212042437_most_loved_story_discovery.sql`
- `20261212042439_member_profile_reporting.sql`
- `20261212042440_add_missing_foreign_key_indexes.sql`
- `20261212042505_optimize_media_asset_admin_policies.sql`

Before resuming normal CLI migrations, reconstruct the missing historical SQL from a trusted schema backup or known-good source, map each recorded version to its exact migration, and verify the local/remote migration lists. Do not fabricate empty migration files or mark migrations applied merely to silence the mismatch.

## Dependency installation

The project currently has no committed npm lockfile. CI uses `npm install`, so transitive dependency resolution can change between runs. Generate and review a real `package-lock.json` from the project environment, commit it, then switch CI and Render installation to `npm ci`.
