# DSquare Stories Operations and Recovery

## Data ownership

- Application source, SQL migrations, and the 128 legacy stories are stored in the GitHub repository.
- Supabase stores accounts, profiles, follows, bookmarks, reading progress/history, reading lists, likes, comments, notifications, creator rewards, advertising records, competition entries, and other dynamic data.
- Story and profile images use external HTTPS URLs. Do not create a Supabase Storage bucket or upload story images unless the storage strategy is deliberately changed.
- Paystack and Resend credentials belong in Render environment variables only. Never commit secrets or paste them into GitHub.

## Before a database migration

1. Confirm the latest GitHub commit and the current Render deployment.
2. Export the current Supabase schema and data using the Supabase Dashboard backup/export tools or the Supabase CLI.
3. Keep the export in a private, encrypted location outside the public repository.
4. Apply one migration at a time and verify the affected tables, policies, functions, and triggers.
5. Check Supabase Security and Performance advisors after schema changes.

## Routine backup checklist

- Export the Supabase database on a regular schedule appropriate to the project’s usage and subscription.
- Keep at least one recent encrypted copy outside the Supabase project.
- Keep GitHub repository history as the source of truth for code, migrations, and legacy static stories.
- Record the Render service name, custom domain, Supabase project reference, and required environment-variable names in the private operator’s password manager.
- Never put API keys, database passwords, Paystack secrets, Resend keys, user exports, or private user data in this document or the public repository.

## Recovery outline

1. Restore the database export into a secure Supabase project.
2. Verify RLS policies, grants, database functions, triggers, and scheduled jobs.
3. Set the restored project URL and public anon key, service-role key, Paystack credentials, Resend credentials, and site URL in Render environment variables.
4. Confirm the Render service is connected to the intended GitHub repository and branch.
5. Deploy the known-good commit.
6. Verify sign-in, story reading, writer publishing, D-Coin wallet, Paystack webhook, advertising, notifications, and scheduled publishing before reopening the site.

## Scheduled publishing

Supabase pg_cron runs private.publish_scheduled_content() once per minute. Check the dsquare-publish-scheduled-content job and its cron.job_run_details history after a restore.

## Payment safety

- D-Coins are virtual platform currency, not cash.
- Creator cash withdrawals remain disabled.
- Never use a real customer payment to test a new checkout or refund path.
- Use Paystack test credentials and a test environment for payment integration tests; only switch to live after the test flow is verified.

## Email delivery

- The verified sender domain is mail.dsquarestories.name.ng.
- Render holds the Resend API key and sender address.
- An administrator can use the Admin Control Centre's Send test email action to send a test to their own account email.
- A successful test confirms basic sender delivery; it does not replace testing each notification template and unsubscribe/consent behavior.

## Manual security setting still required

In Supabase Dashboard, open Authentication → Settings → Password Security and enable Leaked Password Protection. This project setting is not exposed by the connected database tools.
