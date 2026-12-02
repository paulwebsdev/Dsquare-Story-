# DSquareWeb Stories

**Tagline:** Where Every Story Finds Its Reader.

DSquareWeb is planned as a global storytelling and creator community where people can discover, read, write, publish, follow creators, interact, and—once the platform has real revenue—earn from eligible creative work.

## Product principles

- Mobile-first and responsive.
- Useful to readers from the first launch.
- Readers can also become writers using one account.
- Original stories and chapter-based publishing.
- Community features built around genuine engagement.
- D-Coins are an internal virtual currency, separate from real-money creator earnings.
- No mandatory paid APIs. Prefer first-party application logic, open-source packages, and free-tier infrastructure where practical.
- Never promise or credit creator earnings unless supported by actual platform revenue or a funded campaign.
- Story and profile promotion increases visibility; it must never manufacture followers, likes, views, or comments.
- Every image (logo, avatar, story cover, chapter artwork, banner, thumbnail and promotional artwork) must use a public HTTPS URL. No raw image uploads, image binaries in the repository/database, or platform image storage; store only URLs and metadata.

## Planned stack

- Next.js App Router + TypeScript
- Tailwind CSS for responsive UI
- Supabase Auth + PostgreSQL for accounts and application data
- Row Level Security (RLS) on exposed database tables
- Render for application hosting, subject to free-tier limits
- URL-only image handling for every image across the platform; no image uploads or platform image storage

No production secrets or service-role keys belong in the repository or browser code.

## Project phases

1. Foundation, product specification, architecture and database design
2. Visual design system and responsive application shell
3. Authentication, profiles and reader/writer roles
4. Story drafts, publishing, chapters and editing
5. Reading experience, discovery, search and categories
6. Community: follows, likes, comments, saves and notifications
7. D-Coins ledger, coin packages, gifts and transparent promotions
8. Creator eligibility, earnings ledger and wallet
9. Admin moderation, payment review and platform controls
10. Security, accessibility, performance, testing and launch

See the `docs/` directory for the working product and architecture specifications.
