# DSquareWeb Stories

**Where Every Story Finds Its Reader.**

DSquareWeb is a mobile-first storytelling and creator community. Readers discover and read stories; writers publish original work and build an audience.

## Built so far
- Next.js App Router, TypeScript and Tailwind CSS application foundation.
- Separate Supabase project for DSquareWeb, not PaulNova.
- PostgreSQL schema for profiles, categories, tags, stories, chapters, bookmarks and reading progress.
- Row Level Security enabled on all public application tables.
- Supabase cookie-based authentication foundation.
- Sign-up, sign-in, email confirmation callback and password reset screens.
- Responsive homepage, category directory and title search.
- Light/dark theme.
- Strict URL-only image policy: public HTTPS URLs only; no raw image uploads or Supabase Storage.
- Render blueprint and GitHub Actions checks.

## Local setup
1. Use Node.js 22 or newer.
2. Copy .env.example to .env.local.
3. Add the DSquareWeb Supabase project URL and publishable key.
4. Run npm install, then npm run dev.

Never expose a service-role or secret key in browser code or commit it.
See docs/PRODUCT_SPEC.md, docs/ARCHITECTURE.md and docs/BUILD_TRACKER.md.
