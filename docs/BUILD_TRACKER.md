# DSquareWeb Build Tracker

Status date: 2026-12-02

## Current status
- [x] Global URL-only image requirement clarified: every image (logo, avatar, cover, banner, thumbnail, artwork) must use a public HTTPS URL; no raw image uploads or platform image storage.
- [x] Product direction agreed: global storytelling and creator community.
- [x] Domain recorded: dsquareweb.name.ng.
- [x] Brand identity: DSquareWeb Stories.
- [x] Tagline: Where Every Story Finds Its Reader.
- [x] Reader, writer, community and admin feature scope drafted.
- [x] D-Coins concept and separation from cash earnings documented.
- [x] Creator monetization and proposed eligibility thresholds documented.
- [x] No mandatory paid APIs requirement documented.
- [x] Initial product and technical architecture committed.
- [ ] Confirm hosting workspace/service and deployment configuration.
- [ ] Create a separate Supabase project/database for DSquareWeb (do not reuse PaulNova's database).
- [ ] Add application skeleton and initial CI/build check.
- [ ] Implement database modules and RLS in reviewed migrations.
- [ ] Build the responsive application in phases.

## Phase checklist

### Phase 1 — Foundation and architecture
- [x] Product specification
- [x] Technical architecture
- [x] Build roadmap
- [ ] Confirm infrastructure resources
- [ ] App skeleton and baseline checks

### Phase 2 — Design system and application shell
- [ ] Enforce URL-only image handling in shared image components (no upload UI or binary storage)
- [ ] Brand palette and typography
- [ ] Responsive navigation
- [ ] Home/discovery shell
- [ ] Light/dark theme

### Phase 3 — Authentication and profiles
- [ ] Avatar/profile image URL field and URL validation (no file upload)
- [ ] Sign up/sign in
- [ ] Reader/writer profile
- [ ] Secure roles and RLS

### Phase 4 — Publishing
- [ ] Story cover URL field and URL validation (no file upload)
- [ ] Story drafts
- [ ] Story editor
- [ ] Chapters and ordering
- [ ] Publish/unpublish

### Phase 5 — Reading and discovery
- [ ] Story detail
- [ ] Chapter reader
- [ ] Reading progress
- [ ] Categories, tags and search

### Phase 6 — Community
- [ ] Follows
- [ ] Likes
- [ ] Comments
- [ ] Bookmarks
- [ ] Notifications
- [ ] Reports/moderation

### Phase 7 — D-Coins
- [ ] Coin ledger
- [ ] Packages and manual payment verification
- [ ] Gifts and tips
- [ ] Story/profile/comment promotions
- [ ] Fraud controls

### Phase 8 — Creator monetization
- [ ] Eligibility engine
- [ ] Creator earnings ledger
- [ ] Creator dashboard
- [ ] Withdrawal requests
- [ ] Admin review

### Phase 9 — Administration
- [ ] Moderation queue
- [ ] User/story management
- [ ] Configurable thresholds and feature flags
- [ ] Audit logs

### Phase 10 — Launch readiness
- [ ] Security/RLS tests
- [ ] Mobile/accessibility tests
- [ ] Performance and backup checks
- [ ] Terms, privacy, community and monetization policies
- [ ] Domain and production deployment
