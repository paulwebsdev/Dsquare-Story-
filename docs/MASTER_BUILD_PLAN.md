# DSquare Stories — Master Build Plan

Status: active implementation plan  
Production service: `dsquareweb-stories`  
Repository: `paulwebsdev/Dsquare-Story-` (`main`)  
Supabase project: `wurudjahftahslbjerpz`

## Product constraints
- Preserve existing accounts, authentication, live Paystack D-Coin purchase flow, creator levels, automatic story publishing, advertising marketplace, and admin centre.
- Keep all story/cover/avatar/advertising images as HTTPS external URLs. Do not create Supabase Storage buckets or upload image assets.
- Keep the 128 legacy stories as static repository content; do not migrate their story bodies into Supabase.
- Keep Supabase for accounts, profiles, follows, bookmarks, reading progress, likes, comments, notifications, payments, and other dynamic data.
- D-Coins are virtual currency. Do not enable or promise cash withdrawals until a separate compliant, funded withdrawal system is approved and implemented.
- Keep paid boosts separate from organic trending/recommendation ranking.
- Ship in small, reviewable commits and additive migrations; verify builds, database privileges/RLS, payment boundaries, and deployment before declaring features complete.

## Workstreams

### A. Discovery and recommendations
- Personalized For You feed using followed writers, preferred genres, reading progress/completion, bookmarks, and recent engagement.
- Anonymous fallback to global trending and recent stories.
- Genre landing pages, similar-story recommendations, rising/new writers, popular writers.
- Fair ranking: exclude self-engagement, avoid duplicate-read inflation, decay stale activity, and do not let paid boosts alter organic scores.

### B. Reader experience
- Continue Reading and cross-device reading progress.
- Reading history and completion tracking.
- Reading lists/bookmarks and list management.
- Reading preferences (font size, spacing, light/dark reading themes).
- Finished-story recommendations and followed-writer chapter alerts.

### C. Writer studio
- Writer analytics and per-story performance.
- Achievement badges and level-up notifications.
- Draft autosave, scheduled publishing, and chapter management.
- Itemized creator earnings and transaction history.
- Preserve automatic publishing with post-publication moderation/reporting safeguards.

### D. Monetization
- Itemized D-Coin earnings and transaction history.
- Competitions/reward campaigns with transparent eligibility and rules.
- Stronger abuse/fraud controls and idempotent payment/reward processing.
- End-to-end advertising checkout, invoice, refund, dispute, and email notification verification.
- Keep withdrawals disabled until separately reviewed and approved.

### E. Community
- Activity feed and followed-writer updates.
- Comment replies, likes, and moderation controls.
- Writer announcements and reader interaction.
- Shareable story/chapter links and community reading events.

### F. Notifications
- Preferences and read/unread management.
- New chapter, follow, gift, premium sale, and creator-level events.
- Verify Resend domain/API configuration and test delivery without exposing secrets.

### G. Administration and trust
- Platform analytics and exports.
- Creator reward/competition administration.
- Better abuse, spam, report, and moderation workflows.
- Audit all privileged RPCs, RLS policies, views, and admin endpoints.

### H. SEO, quality, and operations
- Complete Google Search Console verification and indexing checks.
- Sitemap, canonical URLs, structured data, social previews, author/genre SEO pages.
- Mobile/desktop accessibility, performance, loading/empty/error states.
- End-to-end account, reading, writing, payment, advertising, and admin tests.
- Backup/recovery verification.

## Delivery gates
1. Audit current schema, RLS, RPC privileges, route handlers, and current production deployment.
2. Implement discovery + reader foundations.
3. Implement writer tools + notifications.
4. Implement monetization/community + admin controls.
5. Complete SEO, security, regression testing, and production verification.

A workstream is complete only after its code is committed, any migration is applied and verified, build/deployment succeeds, and the relevant user journey is tested. Features blocked by third-party DNS/payment verification must be marked pending rather than assumed complete.
