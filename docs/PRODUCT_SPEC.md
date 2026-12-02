# DSquareWeb Product Specification (Working v1)

## 1. Identity

- Product: DSquareWeb Stories
- Domain: dsquareweb.name.ng
- Tagline: Where Every Story Finds Its Reader.
- Audience: Global, mobile-first readership and writers.
- Core promise: Discover stories, read freely, publish original work, connect with creators, and access transparent monetization when eligible.

## 2. Account model

One account can act as both reader and writer. Admin permissions are separate and must never be self-assigned by users.

### Reader capabilities
- Browse featured, trending, newest and category-based stories.
- Read free chapters.
- Follow writers.
- Like and comment on stories/chapters.
- Save stories and maintain reading progress/history.
- Share public story links.
- Receive in-app notifications.
- Purchase/use D-Coins when coin sales are enabled.
- Send gifts/tips where enabled.

### Writer capabilities
- Create and edit story drafts.
- Publish stories and chapter sequences.
- Set title, synopsis, category, tags, cover image URL and content rating. All images throughout the platform are URL-only; no raw image uploads.
- View story-level readership and engagement analytics.
- Manage followers and public author profile.
- Apply for monetization when eligibility rules are met.
- View creator earnings and withdrawal history when approved.

### Admin capabilities
- Review, feature, unfeature, hide or remove stories.
- Manage categories, tags, reports and moderation actions.
- Review monetization applications.
- Configure eligibility thresholds, coin packages, promotions and reward campaigns.
- Review payment evidence and manually approve/reject withdrawal requests.
- Inspect immutable transaction records and audit logs.
- Suspend accounts and handle appeals.

## 3. Main navigation

- Home
- Discover
- Categories
- Write / Creator Studio
- Community
- D-Coins / Wallet
- Notifications
- Profile

Navigation must adapt to authentication and account permissions. Admin tools are shown only to authorized administrators.

## 4. Story taxonomy

Initial categories:
- Romance
- Action & Adventure
- Horror
- Mystery & Suspense
- Fantasy & Supernatural
- Comedy
- Drama
- Science Fiction
- African Stories
- True-Life Stories

Categories and tags are admin-configurable.

## 5. Reading experience

- Story detail page with cover, synopsis, author, category, tags, status and chapter list.
- Chapter reader with readable typography, adjustable font size, light/dark reading themes and previous/next chapter navigation.
- Save reading progress and resume reading.
- Bookmark/save stories.
- Clearly identify free and paid chapters.
- Paid chapter access is disabled until real payment/coin accounting and refund rules are ready.

## 6. Publishing experience

- Draft, preview, publish and edit workflows.
- Stories contain ordered chapters.
- Autosave can be added after core draft persistence works.
- Validate title, synopsis, category and chapter content.
- Every image on the platform (logo, avatars, story covers, chapter artwork, banners, thumbnails and promotional artwork) must be supplied as a public HTTPS URL. No image upload controls, raw image files, data URLs or platform image storage. Store only URLs and metadata; validate and render safely with fallbacks.
- Provide content warnings/ratings and report controls.
- Writers retain authorship; platform terms and takedown/appeal process must be published before public launch.

## 7. Community and discovery

- Follow/unfollow writers.
- Like/unlike stories and comments with one active like per user per target.
- Comments with reporting and moderation.
- Save/bookmark stories.
- Trending and recommendation ranking should be explainable and based on genuine activity; protect against spam and manipulation.
- Paid promotion is visibly labelled as sponsored/promoted.
- Never sell fake followers, likes, views or comments.

## 8. D-Coins and creator economy

D-Coins are an internal virtual currency, not cash and not a promise of cash value.

Potential uses:
- Unlock premium chapters.
- Send virtual gifts and tips.
- Promote stories and profiles.
- Highlight comments.

Rules:
- Keep the D-Coin ledger separate from the real-money creator earnings ledger.
- Purchased D-Coins are not withdrawable or user-transferable in the initial design.
- Coin-funded promotions pay the platform and buy labelled visibility, not artificial engagement.
- Gifts, tips and paid chapter purchases may generate creator earnings only under a published revenue-share policy.
- Do not enable paid coin purchases until pricing, payment verification, refunds, consumer terms, fraud controls and local legal/tax review are ready.
- Initial payment handling may be manual bank-transfer verification; never store card details.
- All balance changes must be represented by append-only ledger transactions, not editable balance fields.

## 9. Creator monetization

Proposed application thresholds (admin-configurable; not automatic approval):
- 1,000 genuine followers.
- 5,000 genuine story likes.
- 10,000 valid story views.
- 5 published stories.
- Account at least 30 days old.
- Good account standing and original content.
- Verified email; identity verification before withdrawals.

Eligibility is subject to quality, originality, fraud and policy review. Views or followers alone do not guarantee income.

Potential earning sources:
- Share of funded advertising revenue.
- Paid chapter revenue share.
- Reader gifts and tips.
- Writer subscriptions.
- Funded competitions and sponsored campaigns.
- Approved referral/ambassador campaigns.

The platform must only distribute revenue it has actually received or a campaign budget that has actually been funded. No guaranteed per-view earnings before there is a funded reward pool.

Initial illustrative shares discussed:
- Advertising creator pool: 40% of eligible net ad revenue.
- Paid chapters: 70% writer / 30% platform.
These are proposals only; final percentages must account for payment fees, taxes, refunds, fraud, hosting and operating costs before launch.

## 10. Wallets and withdrawals

- D-Coin wallet: purchased/earned/spent coin ledger.
- Creator earnings wallet: pending, available, paid and reversed real-money amounts.
- Separate transaction types and permissions.
- Withdrawal requests are manually reviewed initially.
- Minimum payout, supported payout regions, verification, fees, timelines and dispute process must be published before monetization launches.
- No user may withdraw purchased D-Coins directly.

## 11. Trust, safety and moderation

- Report story, chapter, comment, profile and user.
- Admin moderation queue and action history.
- Anti-spam and rate limits.
- Protect against fake views, fake follows and coordinated engagement.
- Plagiarism/originality policy and copyright takedown process.
- Age-appropriate content labels and clear community rules.
- Audit sensitive admin actions and all financial ledger changes.

## 12. Launch strategy

Launch the useful reading and publishing core first. Keep D-Coins purchases, paid chapters and creator withdrawals behind feature flags until accounting, payment verification, legal terms, moderation and fraud controls are tested.

## 13. Non-goals for initial release

- No mandatory paid AI API.
- No image uploads anywhere in the platform; all images are public URLs and no image binaries are stored by DSquareWeb.
- No fake-engagement marketplace.
- No automatic cash rewards without funded revenue.
- No public launch of coin sales or withdrawals before financial controls are ready.
