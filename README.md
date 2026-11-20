# hadu.

A mobile-first Next.js event discovery app for the hadu. brand, based on
[`yola_event_ticketing_product_brief.md`](./yola_event_ticketing_product_brief.md).
The brand uses a lowercase wordmark and a teal, navy, and gold palette.

## Run locally

```bash
npm install
neon env pull --branch dev
npm run db:migrate
npm run db:seed:dev
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## What is in this slice

- Responsive Yola-focused event discovery, search, category filters, and a
  month calendar.
- Event detail pages with local-time display, sharing links, and guest checkout
  for verified live events; sample listings remain non-purchasable.
- A versioned, UI-independent public API that a mobile client can call:
  - `GET /api/v1/events?search=&category=&date=&page=1&pageSize=12`
  - `GET /api/v1/events/{slug}`
  - `GET /api/v1/me` (cookie session or Neon Auth bearer token)
  - `GET /api/v1/organizers/{organizerId}/members` (owner/admin only)
- Event, organiser, and ticket-type records are stored in Neon Postgres.
- Neon Managed Better Auth provides email/password accounts and sessions.
- Organiser access uses operator-assigned `owner`, `admin`, and `staff` roles.
- The protected, mobile-responsive `/dashboard` shows an organiser's events,
  review statuses, and ticket capacity; owners and admins can edit private
  drafts and submit or resubmit them for review.
- The protected `/admin` console supports event review, organiser verification,
  dedicated event/organizer review workspaces, Paystack subaccount mapping,
  and an audit trail. Platform-admin permissions are separate from organizer
  roles.
- Its pricing sheet presents a 5% flat fee on paid tickets, with no fixed
  per-ticket charge; free events are ₦0, with no subscription or setup fees.
- The public `/pricing` page explains the rate and includes a revenue
  calculator. Verified live events support Paystack test-mode checkout,
  ticket inventory holds, payment verification, and browser-based QR receipts.
  Ticket receipts, review updates, and admin alerts are sent through Resend
  when its credentials and webhook settings are configured. Buyers pay the
  listed ticket total; Hadu's 5% share is split from that amount through the
  organizer's Paystack-managed subaccount.
- Sample event data is clearly labeled and cannot be purchased. Paid checkout
  stays disabled until an admin configures a verified organizer's Paystack
  subaccount code at `/admin/organizers`. Test-mode payments do not move real
  money; refunds and check-in scanning are not implemented.

## Project layout

```text
src/
  app/                      Next.js pages and versioned API route handlers
  components/               Shared UI, including the centralized AppLoader
  features/events/           Event UI, presentation types, and date helpers
  features/auth/             Account forms and signed-in UI
  server/events/             Event service, database repository, and seed data
  server/payments/            Paystack initialization, verification, and settlement
  server/auth/               Session and organizer access checks
  server/db/                 Drizzle schema and Neon database client
drizzle/                     Generated SQL migrations
scripts/                     Development database utilities
```

The UI and API both call the event service; API response shapes do not depend
on page components. The Neon-backed event repository serves both clients.
Demo events remain seed input only; the app does not silently fall back to
in-memory data if the database is unavailable. Keep payment verification,
inventory holds, ticket issuance, and check-in authoritative on the server so
web and Android clients can share the same rules.

Use [`src/components/app-loader.tsx`](./src/components/app-loader.tsx) for
page, section, and inline loading states. Select its dark variant only on dark
surfaces so loading feedback stays consistent across the app.

## API contract

Successful responses use
`{ "data": ..., "meta": { "dataMode": "demo", "version": "v1" } }`.
The list endpoint also returns `pagination` with `page`, `pageSize`, `total`,
and `pages`. Errors use
`{ "error": { "code": "...", "message": "..." } }`.
Only published, upcoming events from verified organisers are returned. Demo
events cannot be purchased, and live payments are not enabled. Event responses
include optional `endsAt` plus ticket IDs, available inventory, availability
dates, and per-order limits.

Checkout is exposed as a versioned API so web and mobile clients can share the
same inventory and payment rules:

- `POST /api/v1/payments/checkout` reserves selected tickets and returns a
  Paystack authorization URL, a unique payment reference, and an order access
  token. Free orders are issued immediately.
- `POST /api/v1/payments/verify` accepts that `reference` and `accessToken`,
  verifies payment with Paystack, and returns the receipt and QR ticket tokens.
  Keep the access token in the client session or secure device storage; it is
  required to retrieve the order.
- `POST /api/webhooks/paystack` receives Paystack `charge.success` events and
  verifies their signatures before settlement.

Set `PAYSTACK_SECRET_KEY` to a Paystack **test** secret (`sk_test_...`) in local
development and Vercel Preview deployments, and a **live** secret
(`sk_live_...`) in Vercel Production. The app enforces this separation using
Vercel's `VERCEL_ENV`; keep the secret server-side and never expose it to client
code. Paystack test and live subaccounts are separate: organizers must verify
their payout account in each environment before paid checkout is available.
The checkout return URL is the web app's `/checkout/return` page; mobile
deep-link handoff is not configured.
Paid events require an admin-managed Paystack subaccount code. The buyer is
charged the ticket face value, the configured 5% Hadu share is passed as
`transaction_charge`, and Paystack processing fees are assigned to Hadu's
account. Hadu does not collect organizer bank details or expose Paystack
secret keys in the admin UI.

## Neon database

The app uses pooled `DATABASE_URL` with Neon's HTTP driver for stateless
queries and a pooled WebSocket connection for interactive Drizzle transactions.
This keeps inventory reservation, payment settlement, event submission, and
review/audit writes atomic. Drizzle migrations use the direct
`DATABASE_URL_UNPOOLED` connection. The local
`.env.local` file is ignored by git and must not be committed.

Use Neon development branches for schema and sample data work:

```bash
neon env pull --branch auth-dev
npm run db:generate
npm run db:migrate
npm run db:seed:dev
```

Seed and role-assignment commands refuse to run except on the `dev` or
`auth-dev` branch. Database migrations are restricted to those branches by
default; production migrations require the explicit
`ALLOW_PRODUCTION_MIGRATIONS=true` opt-in, `NEON_BRANCH=production`, and a
direct (unpooled) URL. The migration config loads production environment files
only with that opt-in. Generate new SQL migrations after editing
`src/server/db/schema.ts`, then review the generated SQL before applying it.
The seed command is idempotent and only upserts the sample organisers, events,
and ticket types.

The initial platform-admin grant has separate development and production
commands. The production command requires `.env.production.local` to target
`NEON_BRANCH=production`, the signed-in initial-admin user's production ID,
and an explicit `--confirm-production` flag. It verifies the ID belongs to
`empire4josh@gmail.com` and refuses to run if any production platform admin
already exists. Use the existing admin workflow for any later admin grants.

## Authentication and organizer access

The app uses Neon Managed Better Auth; passwords and sessions are managed by
Neon, not stored in the application schema. `/auth/sign-up` and
`/auth/sign-in` provide email/password account flows, email verification, and
password reset. Successfully authenticated users continue to `/dashboard`.
The protected dashboard lists events for
organizer owners and admins. Platform admins review event submissions and
organizer verification at `/admin`. The initial Super Admin is granted by an
operator-only command on a development branch. Sign in as the intended account
and visit `/admin/setup` to confirm its email and copy its user ID before
running the command. Only `empire4josh@gmail.com` can access this setup page;
other signed-in non-admin accounts receive a not-found page. The organizer
dashboard links platform admins to `/admin` and other organizers to the public
site. Do not grant the role unless the signed-in email is `empire4josh@gmail.com`.
Its pricing sheet displays the initial
5%-per-paid-ticket model. Paystack test keys are used in development and
Preview; Vercel Production uses live keys.
`/account` redirects to the dashboard.

`neon.ts` enables Auth. The development branch must be provisioned with
`neon deploy` before running the app; the CLI pulls `NEON_AUTH_BASE_URL` and
`NEON_AUTH_JWKS_URL` into the ignored local env file. Set a stable
`NEON_AUTH_COOKIE_SECRET` (at least 32 characters) locally and in the app host.
Do not deploy the Auth policy to production until the production branch and
host environment are configured.

## Email delivery

The app sends branded transactional email through Resend. Set
`RESEND_API_KEY` in the local and deployment environments, and verify
`hadu.com.ng` in Resend before using the default sender
`Hadu <hello@hadu.com.ng>`. Optionally set `HADU_EMAIL_FROM`, `ADMIN_NOTIFICATION_EMAIL` (defaults to
`hello@hadu.com.ng`), and `NEXT_PUBLIC_APP_URL` (defaults to
`https://hadu.com.ng`).

The Neon Auth webhook at `/api/webhooks/neon-auth` verifies Neon signatures and
sends OTP emails. The welcome email is triggered after the signed-in user has
successfully verified their email. After deploying the endpoint to a public HTTPS
URL, configure the `send.otp` webhook separately for each Neon branch. Keep it
disabled until
`RESEND_API_KEY` and the verified sender are present in that deployment.
Enable sign-up email verification with verification codes on the same Neon
branch to enforce verification for new accounts. Until the webhook is
configured, Neon uses its default auth-email delivery.

Event submissions and review decisions notify the event contact email. Paid
orders notify the buyer with ticket QR codes and send an admin alert. These
application emails do not change the result of a successful payment or review
if Resend is unavailable; delivery failures are logged on the server.

Organisers can start an event draft at `/create-event` without an account. The
creator opens as a full-screen flow for event basics and an optional poster,
date and venue, ticket options, and a complete preview. End date and time can
be omitted. Ticket types support free or paid prices, quantities, optional
sales dates, and per-order limits; payment setup can wait until after signup.
The draft is saved in that browser so organisers can finish the event before
signing up or signing in. Saving it to an account creates an unverified
organiser profile and an `owner` membership; the event and its ticket types
stay private as a `draft` until it is reviewed. Pre-sign-up drafts are
browser-local and are not available on another device. Saved private drafts
can be edited and submitted from the organizer dashboard. Events returned for
changes can be edited and resubmitted.

Organiser membership is stored separately from authentication with the roles
`owner`, `admin`, and `staff`. Creating a draft can only create an `owner`
membership for the signed-in user and a new organiser profile. Organizer
`admin` and `staff` memberships are assigned by an operator; there is no public
endpoint to grant those roles. To grant a role on a development branch, use the
user ID returned by an authenticated `GET /api/v1/me` request:

```bash
npm run db:grant-organizer-role -- <organizer-slug> <user-id> <owner|admin|staff>
```

Server-side membership checks protect organizer member-list access; both
owner and admin can view members, while staff cannot. API handlers perform
their own authorization checks rather than relying on page redirects.
Platform admin actions independently check the `platform_admins` table,
validate review-state transitions, and append audit records. Admin access
cannot be granted by changing an organizer membership.
Mobile clients can use Neon Auth's JWT endpoint and send
`Authorization: Bearer <token>` to the authenticated API; the backend verifies
the token with the branch JWKS before checking organizer membership.

Apply the admin schema on the `dev` or `auth-dev` Neon branch, then sign in
locally as `empire4josh@gmail.com` and open `/admin/setup`. Confirm the account
email and run the displayed command from the project directory. The grant
script refuses branches outside `dev` and `auth-dev`, and allows only the first
admin grant. Other non-admin accounts cannot view the setup command or admin
dashboard. Admin review actions are available at `/admin`; each action
requires a note when requesting changes or rejecting an organizer or event.
Platform admins can manage all events at `/admin/manage-events`: edit event
details and ticket types, pause and resume published events, and permanently
delete events only when they have no orders. Pausing hides an event from public
discovery and blocks checkout while retaining its orders, tickets, team access,
and reporting. Edits preserve the event's current status, so edits to a
published listing take effect immediately. Ticket types referenced by orders
or tickets cannot be removed, and capacity cannot be reduced below sold or
reserved inventory. Apply the latest database migration before deploying this
event-management workflow.

The WebSocket transaction pool is reused across server requests and is capped
at one connection per app process. Keep checkout, ticket issuance, and any
future check-in validation server-authoritative for web and mobile clients.

## Checks

```bash
npm run lint
npm run typecheck
npm run build
```
