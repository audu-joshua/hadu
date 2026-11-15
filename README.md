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
- Event detail pages with local-time display, sample ticket types, and sharing
  links.
- A versioned, UI-independent public API that a mobile client can call:
  - `GET /api/v1/events?search=&category=&date=&page=1&pageSize=12`
  - `GET /api/v1/events/{slug}`
  - `GET /api/v1/me` (cookie session or Neon Auth bearer token)
  - `GET /api/v1/organizers/{organizerId}/members` (owner/admin only)
- Event, organiser, and ticket-type records are stored in Neon Postgres.
- Neon Managed Better Auth provides email/password accounts and sessions.
- Organiser access uses operator-assigned `owner`, `admin`, and `staff` roles.
- The protected, mobile-responsive `/dashboard` shows an organiser's events,
  draft statuses, and ticket capacity; owners and admins can edit private drafts.
- Its pricing sheet presents a 5% flat fee on paid tickets, with no fixed
  per-ticket charge; free events are ₦0, with no subscription or setup fees.
- The public `/pricing` page explains the planned rate and includes a revenue
  calculator; checkout and fee collection are not live yet.
- Sample event data is clearly labeled in the UI and API. Organisers can
  configure ticket pricing and inventory; checkout and payment verification are
  not enabled yet.

## Project layout

```text
src/
  app/                      Next.js pages and versioned API route handlers
  components/               Shared UI, including the centralized AppLoader
  features/events/           Event UI, presentation types, and date helpers
  features/auth/             Account forms and signed-in UI
  server/events/             Event service, database repository, and seed data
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
Only published, upcoming events from verified organisers are returned. The
database is currently seeded with demo-only records and is not accepting real
sales. Event responses include optional `endsAt` plus ticket quantity,
availability dates, and per-order limits.

## Neon database

The app uses the pooled `DATABASE_URL` for Neon HTTP queries. Drizzle
migrations use the direct `DATABASE_URL_UNPOOLED` connection. The local
`.env.local` file is ignored by git and must not be committed.

Use Neon development branches for schema and sample data work:

```bash
neon env pull --branch auth-dev
npm run db:generate
npm run db:migrate
npm run db:seed:dev
```

Migration, seed, and role assignment commands refuse to run except on the
`dev` or `auth-dev` branch. Generate new SQL migrations after editing
`src/server/db/schema.ts`, then review the generated SQL before applying it.
The seed command is idempotent and only upserts the sample organisers, events,
and ticket types.

## Authentication and organizer access

The app uses Neon Managed Better Auth; passwords and sessions are managed by
Neon, not stored in the application schema. `/auth/sign-up` and
`/auth/sign-in` provide email/password account flows and send authenticated
users directly to `/dashboard`. The protected dashboard lists events for
organizer owners and admins; event submission for review and a platform-admin
console are not implemented yet. Its pricing sheet displays the initial
5%-per-paid-ticket model, but checkout and fee collection are not live yet.
`/account` redirects to the dashboard.

`neon.ts` enables Auth. The development branch must be provisioned with
`neon deploy` before running the app; the CLI pulls `NEON_AUTH_BASE_URL` and
`NEON_AUTH_JWKS_URL` into the ignored local env file. Set a stable
`NEON_AUTH_COOKIE_SECRET` (at least 32 characters) locally and in the app host.
Do not deploy the Auth policy to production until the production branch and
host environment are configured.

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
can be edited from the organizer dashboard; submission for review is not
implemented yet.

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
Mobile clients can use Neon Auth's JWT endpoint and send
`Authorization: Bearer <token>` to the authenticated API; the backend verifies
the token with the branch JWKS before checking organizer membership.

Neon HTTP is used for the current stateless event reads. Ticket checkout and
inventory reservations are not implemented; when they are, use a transaction-
capable Neon connection for atomic inventory operations.

## Checks

```bash
npm run lint
npm run typecheck
npm run build
```
