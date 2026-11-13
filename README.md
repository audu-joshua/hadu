# hadu.

A mobile-first Next.js event discovery prototype for the hadu. brand, based on
[`yola_event_ticketing_product_brief.md`](./yola_event_ticketing_product_brief.md).
The brand uses a lowercase wordmark and a teal, navy, and gold palette.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## What is in this first slice

- Responsive Yola-focused event discovery, search, category filters, and a
  month calendar.
- Event detail pages with local-time display, sample ticket types, and sharing
  links.
- A versioned, UI-independent public API that a mobile client can call:
  - `GET /api/v1/events?search=&category=&date=&page=1&pageSize=12`
  - `GET /api/v1/events/{slug}`
- Sample event data is clearly labeled in the UI and API. Checkout, accounts,
  persistence, and ticket validation are not enabled yet.

## Project layout

```text
src/
  app/                      Next.js pages and versioned API route handlers
  components/               Shared site chrome
  features/events/           Event UI, presentation types, and date helpers
  server/events/             Event repository boundary and demo data provider
```

The UI and API both call the event service; API response shapes do not depend
on page components. `EventRepository` is the persistence boundary. Replace
`demoEventRepository` with a database-backed implementation before adding
organiser workflows or using real listings. Keep payment verification,
inventory holds, ticket issuance, and check-in authoritative on the server so
web and Android clients can share the same rules.

## API contract

Successful responses use
`{ "data": ..., "meta": { "dataMode": "demo", "version": "v1" } }`.
The list endpoint also returns `pagination` with `page`, `pageSize`, `total`,
and `pages`. Errors use
`{ "error": { "code": "...", "message": "..." } }`.
Only published, upcoming events are returned. The current provider is
intentionally demo-only; it is not persistent and must not be used for real
sales.

## Checks

```bash
npm run lint
npm run typecheck
npm run build
```
