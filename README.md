# VibePass

Event ticketing for Ghana: discover events, pay with Mobile Money or card through Paystack, and keep signed, offline-capable QR tickets on your phone. It installs to the iPhone home screen as a PWA.

**Stack:** Next.js 16 (App Router, `proxy.ts`), React 19, Tailwind CSS v4, Supabase (Postgres, Auth, RLS), Paystack, Vitest with PGlite.

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # unit, component and database (RLS) tests
npm run verify       # typecheck, lint, test and build
```

Without Supabase environment variables, the app runs in **demo mode**: sample events are shown, and accounts and payments are disabled.

## Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | Anon or publishable key (RLS enforces access) |
| `NEXT_PUBLIC_SITE_URL` | public | Canonical URL, e.g. `https://vibepass-six.vercel.app` |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | Order fulfilment and staff account creation |
| `PAYSTACK_SECRET_KEY` | **server only** | Initialises and verifies payments, verifies webhook signatures |

Never prefix secrets with `NEXT_PUBLIC_`. `src/lib/env.server.ts` imports `server-only`, so the build fails if a secret is used in client code.

## Deploying, or upgrading an existing database

1. **Apply the migration.** Paste `supabase/migrations/0002_secure_platform.sql` into the Supabase SQL editor and run it. It is idempotent. It closes the public access that 0001 opened, quarantines the old plaintext-password table as `legacy_profiles` (dropping the password column), and installs RLS policies, RPCs and audit triggers.
2. *(Optional)* Run `supabase/seed.sql` to move the demo events to 2027.
3. **Migrate the old accounts.** Run:
   ```bash
   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… SITE_URL=… node scripts/migrate-legacy-users.mjs --dry-run
   ```
   Then run it again without `--dry-run`. Users get password-reset emails, because their old passwords were exposed and must be treated as compromised.
4. **Create the first super admin.** Sign up normally, then run this in SQL:
   ```sql
   update public.profiles set role = 'super_admin' where email = 'you@example.com';
   ```
5. **Configure Supabase Auth.** Set the Site URL to your production domain (never a preview URL, which sits behind Vercel's login) and add `https://<domain>/auth/callback` to the redirect URLs.
   - **Email templates.** Under Authentication → Emails, paste `supabase/templates/confirm-signup.html` into *Confirm signup* and `supabase/templates/reset-password.html` into *Reset password*. Their links use `token_hash`, so they work in whichever browser the mail app opens. The signup email also carries a code that people type into the installed iPhone app, which a link can never open.
   - **Custom SMTP.** Supabase's built-in mailer only delivers to your own team's addresses, at a few emails an hour, and always signs as "Supabase Auth". Under Authentication → Emails → SMTP Settings, add a provider (Resend, Brevo, Postmark…) with sender name **VibePass**.
   - **Cover image storage.** Run `supabase/migrations/0003_event_images.sql`, which creates the public `event-images` bucket.
6. **Configure the Paystack webhook.** In the Paystack dashboard, set the webhook URL to `https://<domain>/api/webhooks/paystack`.
7. **Set the environment variables** above in Vercel, then redeploy.

## Architecture

```
src/
  proxy.ts              per-request CSP nonce, session refresh, server-side route guards
  app/                  server-component pages; route handlers under api/
  components/           UI (ui/ primitives: Icon, Dialog, Toast, QuantityStepper…)
  lib/domain/           pure, framework-free business rules (money, pricing, cart,
                        dates/ICS, search, roles, validation, resale cap, ticket
                        codes, Paystack) — 100% unit tested
  lib/server/           checkout + admin services with injected deps (unit tested)
  lib/data/             Supabase row mappers and repositories
supabase/
  migrations/           0001 legacy baseline, 0002 secure platform
  tests/                PGlite harness: RLS and RPC behaviour per role
public/sw.js            service worker
```

### How a purchase works

1. The browser posts `{eventId, cart, email, phone}` to `/api/checkout`. **No prices are sent.** The endpoint checks the origin (CSRF) and the session.
2. `create_order`, which only the service role can call, prices the order from the database. It locks the tiers in a deterministic order, decrements inventory, and holds it for 15 minutes.
3. The buyer pays on Paystack's hosted page, so card numbers and MoMo PINs never reach VibePass (PCI SAQ-A).
4. Paystack redirects to `/checkout/verify` and also calls the webhook. Both paths re-verify the transaction through the Paystack API and call `fulfill_order`. That call is idempotent and rejects underpayment and any currency other than GHS.
5. Tickets are issued with HMAC-signed codes in the form `VP1.<id>.<version>.<sig>`. A resale bumps the version, so old screenshots stop working. Gate staff scan with `/admin/check-in`, which uses the camera via BarcodeDetector or jsQR on iOS.

### Security summary

- Supabase Auth uses bcrypt hashing and HttpOnly cookie sessions through `@supabase/ssr`. Roles live in the database and can't be set at signup.
- RLS is deny-by-default with column-level grants. Organizers only see and edit their own events and those events' orders, and their new events need admin approval.
- Audit logs are written by database triggers, so clients cannot write or forge them.
- Headers: nonce-based CSP with `strict-dynamic`, HSTS, `frame-ancestors 'none'`, nosniff, Referrer-Policy and Permissions-Policy.
- Redirect targets are validated to block open redirects. Inputs are validated with zod on both client and server.
- Resale prices are capped at face value + 10%, enforced in the database.

### PWA and iPhone install

Open the site in Safari, tap **Share**, then **Add to Home Screen**. The app opens full-screen with:

- the manifest and generated icons, including a maskable icon and `apple-touch-icon`
- iOS launch screens for every current iPhone size
- `viewport-fit=cover` with safe-area padding
- a service worker that keeps the user's tickets usable offline, served from `/offline` and wiped on sign-out

## Known follow-ups

- Rate limiting for auth and checkout. Supabase Auth limits sign-in attempts already; add Vercel WAF or Upstash rules for `/api/*`.
- Transactional email for tickets and receipts. Paystack sends payment receipts; ticket emails need a provider such as Resend.
- Refunds for `needs_refund` orders are processed manually from the Paystack dashboard.
- The legal pages (`/privacy`, `/terms`) and the support email addresses are templates and must be replaced before launch.
