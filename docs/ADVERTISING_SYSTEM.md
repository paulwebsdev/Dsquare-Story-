# DSquare Stories Advertising System

## Architecture

- Supabase stores advertiser accounts, packages, campaigns, Paystack payment records, invoices, and campaign events.
- Next.js server routes initialize and verify Paystack transactions. The existing `/api/paystack/webhook` endpoint dispatches both D-Coin purchases and advertising purchases.
- Advertiser checkout uses the server-side package price; browser-supplied amounts are never trusted.
- Successful payment is fulfilled by `public.process_advertising_payment`, a service-role-only SECURITY DEFINER RPC that locks the order and campaign, validates amount/currency, applies the package duration, updates payment/campaign state, and creates an invoice in one database transaction.
- Public campaign visibility requires approval, a paid (or explicitly admin-sponsored) payment state, an eligible delivery status, and an in-range schedule.
- Ad impressions and clicks are recorded in `ad_events`; a database trigger increments campaign counters. Event IDs are unique, and event endpoints apply a short-window per-IP throttle using an HMAC hash rather than storing raw IP addresses.
- Advertiser-facing invoice pages are authenticated and owner-scoped. They can be printed or saved as PDF from the browser.

## Main database objects

- `advertiser_accounts`: advertiser business profile and approval state.
- `advertising_packages`: package duration, placement, NGN price and active switch.
- `ad_campaigns`: campaign creative, review/payment state, schedule and delivery metrics.
- `ad_payments`: Paystack references, verified amounts and payment state.
- `ad_events`: impression/click events and privacy-preserving IP hash.
- `ad_invoices`: receipt/invoice record created on successful payment.

All six tables have RLS enabled. Advertisers can only read their own account, campaigns, payments, invoices and campaign analytics. Public users can only read eligible live campaign rows. Admin access is checked through the platform's existing admin policy. Payment fulfillment uses the server-only service role and is not exposed to browser clients.

## Advertiser workflow

1. Sign in and open `/advertise`.
2. Create a business profile.
3. Admin approves the advertiser account.
4. Advertiser chooses an active package and submits creative.
5. Admin reviews and approves or rejects the campaign.
6. After approval, advertiser pays through Paystack.
7. Verified payment activates or schedules the campaign for the package duration.
8. Advertiser views impressions, clicks, CTR, payment history and printable invoices.

## Admin workflow

Open `/admin/advertising` from the main admin dashboard. Admins can approve/suspend advertiser accounts, create packages, edit package prices, enable/disable packages, approve/reject campaigns, pause/resume delivery, view payments, invoices and performance metrics. Actions are written to the admin audit log.

## Initial pricing and launch safeguards

Four example NGN packages were seeded but deliberately left inactive:

- Starter: 7 days, ₦5,000
- Standard: 14 days, ₦9,000
- Business: 30 days, ₦15,000
- Featured: 30 days, ₦25,000

These are examples, not approved public prices. Keep them inactive until prices, campaign terms, prohibited-advertising rules, refund handling and advertiser support procedures are approved.

## Known rollout boundaries

- The advertiser portal currently accepts HTTPS image URLs; it does not upload creative files into Supabase Storage.
- Notifications are delivered in-app through the existing notification feed. Dedicated advertiser email notifications are not yet configured.
- Analytics are baseline impressions/clicks/CTR. They are not certified viewability or fraud-proof billing metrics; do not sell CPM/CPC guarantees on this basis.
- Refunds, chargeback reconciliation, tax invoices and accounting exports require a separate operational workflow before broad paid-ad launch.
- The initial packages remain inactive so no advertiser can pay until an administrator explicitly enables an approved package.
