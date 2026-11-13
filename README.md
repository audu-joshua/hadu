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
- Event, organiser, and ticket-type records are stored in Neon Postgres.
- Sample event data is clearly labeled in the UI and API. Checkout, accounts,
  and ticket validation are not enabled yet.

## Project layout

```text
src/
  app/                      Next.js pages and versioned API route handlers
  components/               Shared site chrome
  features/events/           Event UI, presentation types, and date helpers
  server/events/             Event service, database repository, and seed data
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

## API contract

Successful responses use
`{ "data": ..., "meta": { "dataMode": "demo", "version": "v1" } }`.
The list endpoint also returns `pagination` with `page`, `pageSize`, `total`,
and `pages`. Errors use
`{ "error": { "code": "...", "message": "..." } }`.
Only published, upcoming events from verified organisers are returned. The
database is currently seeded with demo-only records and is not accepting real
sales.

## Neon database

The app uses the pooled `DATABASE_URL` for Neon HTTP queries. Drizzle
migrations use the direct `DATABASE_URL_UNPOOLED` connection. The local
`.env.local` file is ignored by git and must not be committed.

Use the Neon `dev` branch for schema and sample data work:

```bash
neon env pull --branch dev
npm run db:generate
npm run db:migrate
npm run db:seed:dev
```

Migration and seed commands refuse to run unless `NEON_BRANCH=dev`. Generate
new SQL migrations after editing `src/server/db/schema.ts`, then review the
generated SQL before applying it. The seed command is idempotent and only
upserts the sample organisers, events, and ticket types.

Neon HTTP is used for the current stateless event reads. Ticket checkout and
inventory reservations are not implemented; when they are, use a transaction-
capable Neon connection for atomic inventory operations.

## Checks

```bash
npm run lint
npm run typecheck
npm run build
```
