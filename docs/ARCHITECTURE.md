# DSquareWeb Technical Architecture (Working v1)

## 1. Architecture overview

A modular monolith is the safest first architecture: one web application, one PostgreSQL database, clear domain modules, and server-side authorization. Avoid microservices and paid third-party APIs until scale proves they are necessary.

### Proposed stack
- Next.js App Router with TypeScript.
- Tailwind CSS and accessible component primitives.
- Supabase Auth for identity and PostgreSQL for application data.
- Render web service for hosting, subject to current plan limits and cold-start/availability trade-offs.
- URL-only image policy across the entire platform: every actual image (logo, avatar, story cover, banner, thumbnail, illustration and other image) is referenced by a public HTTPS URL; do not upload or store raw image files in the repository, app, or Supabase Storage.
- Browser-side processing for any future simple utilities; server-side logic for trusted financial and permission-sensitive operations.

## 2. Application modules

- Identity: sign-up, sign-in, sessions, profile.
- Stories: story metadata, drafts, publishing, chapters.
- Reading: chapter access, progress, bookmarks.
- Discovery: categories, tags, featured, trending, search.
- Community: follows, likes, comments, reports.
- Notifications: in-app notification feed.
- Coins: coin packages, purchase verification, spending ledger.
- Creator economy: eligibility, earnings ledger, payout requests.
- Promotions: campaign purchase, placement, impressions and reporting.
- Administration: moderation, configuration, audit trail.

Keep each module in its own application folder/service boundary. Avoid circular dependencies.

## 3. Initial database domains

### Identity and roles
- profiles: user-facing profile fields linked to auth user ID.
- user_roles: controlled roles such as admin/moderator; users cannot grant themselves elevated roles.
- creator_applications: eligibility snapshot, status, reviewer and timestamps.

### Stories and reading
- categories
- tags
- stories
- story_tags
- chapters
- reading_progress
- bookmarks

### Community
- follows
- story_likes
- comments
- comment_likes (if comment likes are enabled)
- notifications
- reports
- moderation_actions

### Virtual economy
- dcoin_packages
- coin_orders
- dcoin_ledger (append-only)
- gifts
- gift_transactions
- promotions
- promotion_impressions

### Creator finance
- creator_earnings_ledger (append-only)
- withdrawal_requests
- payout_records
- revenue_periods
- creator_reward_allocations

### Operations
- platform_settings
- feature_flags
- audit_logs

Do not implement all tables in one unreviewed migration. Build and test by module.

## 4. Financial correctness

- Store money as integer minor units (for example, kobo/cents) with an explicit currency code; never use floating point.
- D-Coins are integer units and have no implicit cash conversion.
- Use append-only ledger rows for coin and cash movements.
- A transaction must be atomic and idempotent: retries cannot double-credit or double-spend.
- Never trust client-submitted balances, prices, creator shares, or eligibility status.
- Server-side functions validate ownership, balance, item availability and transaction state.
- Admin adjustments require reason, actor and audit log.
- Manual payment confirmation must record evidence/reference, reviewer and timestamp.
- Keep D-Coins and real-money creator earnings in distinct tables and UI.

## 5. Security

- Enable Row Level Security on every exposed Supabase table.
- Use ownership checks in policies; authenticated status alone is not authorization.
- Store admin authorization in trusted server-controlled role data, not user-editable profile metadata.
- Never expose Supabase service-role/secret keys in browser code or NEXT_PUBLIC variables.
- Keep privileged financial operations server-side.
- Validate and sanitize user content; render story content safely.
- Rate-limit authentication, comments, likes, follows, reports and financial actions.
- Add audit logs for admin and money-related operations.
- Use HTTPS and secure session handling.

## 6. Images and files — URL-only policy

- Every actual image across DSquareWeb must be supplied through a public HTTPS URL: brand logo, profile/avatar images, story covers, chapter artwork, banners, thumbnails, promotional artwork and any other image content.
- Do not upload raw image files through the website, commit image files to the repository, save image binaries in the database, or use Supabase Storage for images.
- Store only the image URL and relevant metadata in PostgreSQL.
- The writer/admin image fields accept URLs, not file uploads. The UI must not present an upload-image control.
- Prefer stable externally hosted public image URLs. Blogger-hosted image URLs are an accepted option, but the system should not be hard-coded to one host.
- Validate HTTPS URLs and reject unsafe schemes such as javascript: and data:. Where practical, validate that the remote resource is an image and handle failed, blocked or removed URLs gracefully.
- Use a shared safe image component with explicit dimensions, responsive loading, alt text and a fallback image URL.
- Avoid private, expiring or unstable links. Explain that the external host controls image availability and bandwidth.
- Icons and simple decorative UI shapes should use code/CSS or an icon library rather than creating unnecessary image files.
- Any future exception to this URL-only rule requires an explicit product decision from the owner before implementation.

## 7. Search and discovery

- Start with PostgreSQL full-text search and indexed category/tag filters.
- Trending can use transparent weighted signals such as valid reads, completion, likes and recency.
- Exclude suspicious traffic and cap the effect of repeated actions.
- No paid search API required initially.

## 8. Deployment and environments

- Keep development, preview and production environment variables separate.
- Connect GitHub main branch to Render only after the initial app builds locally/CI.
- Map dsquareweb.name.ng after the deployment URL and health checks are stable.
- Never commit .env files, service-role keys, database passwords or payment credentials.
- Monitor free-tier limits and plan for backups/export.

## 9. Testing requirements

- Unit tests for validation, permissions, eligibility and ledger calculations.
- Integration tests for auth, story publishing, reading access and transactions.
- RLS tests proving users cannot edit another user's stories, profile, wallet or earnings.
- Financial tests for duplicate callbacks, retries, insufficient balances, refunds and reversals.
- Mobile viewport and accessibility checks.
- End-to-end tests for reader and writer journeys.

## 10. Implementation order

1. Establish repository conventions, app skeleton and environment example.
2. Build shared layout and design tokens.
3. Add auth/profile with RLS.
4. Add stories, chapters and reading.
5. Add discovery and community.
6. Add notifications.
7. Add D-Coin ledger and admin-controlled manual payment verification.
8. Add creator earnings ledger and manual withdrawal workflow.
9. Add moderation/admin controls and feature flags.
10. Harden, test and launch.


## 11. Phase 8–10 implementation notes

- Story slugs are globally unique because public story routes use /story/[slug].
- Writer-created stories remain drafts until a published chapter exists and required metadata passes a database trigger.
- Community tables (follows, story_likes, comments, content_reports) all have RLS and uniqueness/ownership checks.
- Notification records are generated by private-schema database trigger functions, not direct client inserts.
- The public chapter catalog is a dedicated RLS-protected metadata-only table, populated by private-schema triggers. Premium chapter bodies remain in the separately protected chapters table.
- Do not enable financial/coin features in this batch.


## 12. Creator analytics and engagement

- `story_views` stores one row per authenticated reader, story and UTC day; primary key prevents repeat counts within the same day; the story author is excluded from tracking.
- RLS allows authenticated users to insert only their own view and allows story authors to read view rows for their own stories.
- Writer metrics query view counts, story likes and follower totals; analytics currently excludes anonymous readers.
- Writer UI edits story and chapter records directly through ownership-constrained RLS. Preview is local client rendering and does not publish draft content.
