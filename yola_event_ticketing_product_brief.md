# Yola Event & Ticketing Platform

## Product brief and branding handover

**Document purpose:** Product direction, MVP scope and initial branding
brief for use with Claude.\
**Working name:** Yola Tickets (placeholder; not final)\
**Initial market:** Yola, Adamawa State, Nigeria\
**Product model:** Event discovery + online ticketing + organiser
management\
**Status:** Pre-development product brief

------------------------------------------------------------------------

## 1. Product vision

Build a trusted, locally focused event discovery and ticketing platform
for Yola. People should be able to discover events happening around
them, plan ahead using a calendar, purchase tickets and share events
with friends. Event organisers should be able to create and manage
events, sell tickets, monitor attendees and validate entry using
ordinary smartphones.

The product has two connected experiences:

1.  **Attendee experience:** Public event discovery, event details,
    ticket purchasing, ticket access and sharing. Attendees do not need
    to create platform accounts.
2.  **Organiser experience:** Authenticated dashboard for creating
    events, configuring tickets, tracking sales, managing attendees and
    operating event check-in.

The initial market is Yola. The product should be designed so it can
expand to other Adamawa locations later without requiring a fundamental
redesign.

### Core value proposition

**For attendees:** Find out what's happening in Yola, plan ahead and get
a ticket without creating an account.

**For organisers:** Sell tickets online and manage event entry without
needing specialised scanning hardware or complicated software.

------------------------------------------------------------------------

## 2. Product principles

-   Local-first: prioritise events and organisers in Yola.
-   Low friction: attendees can browse and purchase as guests.
-   Mobile-first: attendee pages and the check-in experience must work
    well on phones.
-   Trust and verification: only approved events appear publicly;
    payments and tickets must be verified server-side.
-   Simple operations: organisers should be able to run check-in using
    Android phones and their cameras.
-   Shared platform: web and Android clients use the same backend,
    database and business rules.
-   MVP discipline: launch the essential ticketing and discovery
    workflows before adding advanced features.

------------------------------------------------------------------------

## 3. User types and access

### Public attendee (no account)

Attendees can: - Browse published events without signing in. - Search
and filter events. - View event dates, times, venue, description, flyer
and ticket prices. - Browse events in a calendar. - Share event links
through WhatsApp and other device share options. - Purchase tickets
using guest checkout. - Receive ticket confirmation and QR ticket by
email. - Open a secure ticket link later without creating an account.

At checkout, collect the buyer's name and email address. For orders
containing multiple tickets, capture the required attendee details for
each ticket where the organiser requires them.

### Organiser (account required)

Organisers can: - Register and sign in. - Create and manage their
organiser profile. - Submit verification information. - Create, edit and
submit events for approval. - Configure ticket types, prices, quantities
and sales windows. - View orders, ticket sales and attendees. - Invite
event check-in staff. - Open the event scanner. - View check-in totals
and history. - View payment, fee and payout records permitted for their
account.

### Event check-in staff (restricted access)

Staff are invited by an organiser and assigned to specific events. They
can: - Open assigned event check-in. - Scan and validate tickets. - See
the minimum attendee/ticket details required for entry. - See whether a
ticket has already been used.

They must not see organiser financial information, unrelated events or
platform administration functions.

### Platform administrator

Platform administrators can: - Review and verify organisers. - Approve,
reject or request changes to event submissions. - Manage users and event
visibility. - Monitor events, orders, payments and platform fees. -
Handle reported events, disputes and refund workflows. - Manage platform
configuration and audit records.

**Architecture note:** This is a multi-tenant SaaS with organiser-level
data isolation. Attendees use guest checkout and do not have platform
accounts. Do not describe the product as single-tenant.

------------------------------------------------------------------------

## 4. Attendee experience and event discovery

Event discovery is a first-class product feature, not a secondary page.

### Main public sections

-   **Explore:** Published and upcoming events.
-   **Calendar:** Calendar view showing events by date; selecting a date
    filters the event list.
-   **Categories:** For example concerts, parties, conferences,
    workshops, religious events, education and community events.
-   **Event details:** Full event information, venue, date/time,
    organiser information where appropriate, ticket categories,
    availability and purchase action.
-   **My ticket / ticket access:** Secure ticket link received by email.
    No account creation required.

### Discovery functions

-   Show upcoming events in chronological order.
-   Filter by date, category and (when useful) venue or area.
-   Show ticket availability or sold-out status.
-   Clearly label free and paid events.
-   Support event sharing with a canonical public URL and social preview
    metadata.
-   Include a prominent WhatsApp share action and native share action
    where supported.
-   Only approved, published and currently visible events appear in
    public discovery.
-   Draft, pending, rejected, cancelled and unpublished events must not
    appear as purchasable public listings.

### Calendar behaviour

The calendar should support month navigation and clear event markers on
dates with published events. Selecting a date should show the relevant
events. For the MVP, a simple month calendar plus chronological event
list is sufficient; advanced personal calendar sync can wait.

------------------------------------------------------------------------

## 5. Organiser event management

### Event creation fields

-   Event title
-   Short summary and full description
-   Flyer/cover image
-   Category
-   Start and end date/time
-   Venue name and address/location description
-   Organiser/contact information
-   Ticket sales opening and closing time
-   Event capacity (where applicable)
-   Ticket types and quantities
-   Event terms or entry notes

### Event lifecycle

Suggested statuses: - Draft - Pending approval - Changes requested -
Published - Sold out (derived from inventory, not necessarily a manual
status) - Cancelled - Completed

Organisers can edit drafts. Changes to key details of a published event
may require re-approval. Admin approval controls public visibility.

### Ticket types

Support: - Free tickets - Paid tickets - Multiple categories such as
Regular, VIP and VVIP - Price and quantity per ticket type - Sales
start/end windows - Per-order purchase limits

Early-bird tickets can be supported if straightforward, but are not
essential to the first working prototype.

------------------------------------------------------------------------

## 6. Checkout, payments and ticket issuance

### Guest checkout flow

1.  Attendee opens a public event page.
2.  Selects ticket type and quantity.
3.  Enters buyer name and email, plus any required attendee details.
4.  Reviews order and fees.
5.  Proceeds to payment provider checkout.
6.  Backend verifies payment using the provider's verified
    response/webhook.
7.  On confirmed payment, the system issues the ticket(s).
8.  Each ticket receives a unique, unguessable identifier and QR code.
9.  Ticket email is sent with event details and a secure ticket link.

### Payment requirements

-   Integrate a Nigerian payment provider, initially evaluate Paystack.
-   Never issue a paid ticket based solely on a browser redirect,
    client-side success message or payment screenshot.
-   Verify provider webhook signatures and/or verify the transaction
    server-side.
-   Make webhook processing idempotent so repeated notifications cannot
    issue duplicate tickets.
-   Store provider reference, order reference, amount, currency, status
    and timestamps.
-   Handle pending, successful, failed and abandoned payments.
-   Reconcile order totals and ticket inventory on the server.
-   Investigate provider support, fees, settlement rules and
    split-payment/subaccount requirements before deciding how organisers
    receive funds.

### Ticket inventory safety

Prevent overselling. Use a temporary reservation/hold during checkout
with an expiry, then confirm inventory only when payment is verified.
Expired unpaid reservations should release inventory. Ensure concurrent
purchases cannot exceed the available quantity.

### Ticket delivery

-   Email each issued ticket or provide a secure order/ticket access
    page.
-   Include event name, date, venue, ticket category, attendee name if
    collected, order/ticket reference and QR code.
-   Provide a way to resend the ticket email.
-   Do not expose sensitive personal information in the QR payload.

------------------------------------------------------------------------

## 7. QR ticket and event check-in

### No dedicated scanner hardware required

The organiser or assigned staff member can use an ordinary Android
smartphone. The phone camera reads the QR code. A browser-based scanner
can use camera permission; an Android app can use its camera/barcode
scanning capability.

### Check-in workflow

1.  Organiser/staff signs in.
2.  Opens an assigned event.
3.  Selects Check-in / Scanner.
4.  Grants camera permission.
5.  Points the phone at the attendee's QR ticket.
6.  Scanner reads a ticket token/identifier.
7.  Client sends it to the backend.
8.  Backend verifies that the ticket exists, belongs to the selected
    event, is valid and has not already been checked in.
9.  Backend atomically records check-in.
10. Scanner displays a clear result.

### Scanner outcomes

-   **Valid:** Green success state; show minimal attendee and ticket
    information.
-   **Already used:** Red duplicate/used state; show prior check-in time
    if available.
-   **Invalid:** Red invalid state.
-   **Wrong event:** Clear rejection.
-   **Network/server problem:** Show that validation could not be
    completed; do not treat the ticket as admitted.

### Critical security and reliability requirements

-   QR code should contain a random, non-guessable token or opaque
    identifier, not a sequential database ID or personal data.
-   Server performs the authoritative validation.
-   Check-in must be atomic so two phones scanning the same ticket
    concurrently cannot both admit it.
-   Record event, ticket, staff member/device where appropriate,
    timestamp and result.
-   Enforce staff permissions per event.
-   Provide clear feedback and avoid accidental repeated scans.
-   Use HTTPS; browser camera access generally requires a secure
    context.
-   Online scanning is the MVP approach.

### Offline scanning

Offline scanning is a later enhancement. It requires securely
downloading a signed event ticket manifest to authorised devices, local
validation, local check-in records and synchronisation/conflict
handling. Multiple disconnected scanners cannot guarantee global
duplicate prevention in real time. Do not promise fully reliable offline
duplicate prevention in the MVP.

------------------------------------------------------------------------

## 8. Web and Android application strategy

Build one backend and expose shared APIs for all clients.

### Web application

-   Public event discovery and event pages.
-   Guest checkout and ticket access.
-   Organiser dashboard.
-   Platform admin dashboard.
-   Mobile-friendly browser scanner for the MVP.

### Android application

The Android app is planned as a companion client using the same backend.
Prioritise: - Event discovery and calendar. - Event details and
sharing. - Guest ticket purchase. - Secure ticket access. -
Organiser/staff login and event QR scanning, if time permits.

Suggested approach: React Native with Expo, subject to checking current
camera/barcode scanning library support. Do not duplicate business logic
in the mobile app. The backend remains authoritative for payment,
inventory, ticket issuance and check-in.

For a weekend prototype, complete the responsive web experience first
and keep the API architecture Android-ready. A basic Android proof of
concept is optional; do not compromise the core web workflow to build
two incomplete clients.

------------------------------------------------------------------------

## 9. Suggested technical stack

Initial proposal, subject to developer confirmation: - Frontend/web:
Next.js - Backend/API: Next.js route handlers or a clearly separated API
layer - Database: MongoDB - Organiser authentication: Auth.js, Clerk or
another suitable provider - Payments: Paystack evaluation - Email:
Resend or another transactional email provider - Image storage:
Cloudinary or Supabase Storage - QR generation: established QR code
library - Web scanning: ZXing browser or equivalent - Android: React
Native + Expo - Hosting: Vercel or suitable deployment platform

Do not hard-code provider assumptions into the domain model. Keep
payment, email and storage integrations behind service modules where
practical.

------------------------------------------------------------------------

## 10. Initial data model

Suggested collections/entities: - `users`: organiser, staff and admin
identities/roles - `organisers`: organiser profile and verification
state - `events`: event details, owner, venue, dates and publication
status - `ticketTypes`: event ticket categories, price, inventory and
sales windows - `orders`: buyer, event, line items, totals and order
status - `tickets`: individual ticket token, event, order, attendee
details and status - `payments`: provider references, amount, status and
verification metadata - `checkIns`: ticket, event, staff, timestamp and
check-in result - `staffAssignments`: staff-to-event permissions -
`payouts`: organiser settlement records and status - `auditLogs`:
important admin, payment and event actions

Important constraints: - Every event belongs to an organiser. -
Organisers can only access their own events and associated records. -
Staff access is limited to explicitly assigned events and check-in
operations. - Each ticket has a unique random token. - A ticket can only
have one successful check-in. - Payment references must be unique. -
Webhook processing must be idempotent. - Ticket inventory updates must
be concurrency-safe.

------------------------------------------------------------------------

## 11. MVP scope and priorities

### Must-have for a working prototype

1.  Organiser sign-in.
2.  Basic admin ability to approve/publish events (can be simple for
    prototype).
3.  Organiser creates and edits an event.
4.  Organiser configures free/paid ticket categories and quantities.
5.  Public event listing and event detail page.
6.  Event calendar with date filtering.
7.  Guest checkout form.
8.  Payment integration in test mode, or a clearly labelled simulated
    payment flow if provider setup is not ready.
9.  Ticket generation with unique QR code after confirmed/simulated
    successful payment.
10. Ticket email or a demonstrable ticket access page.
11. Organiser attendee/order list.
12. Smartphone camera QR scanning.
13. Server-side ticket validation and duplicate check-in prevention.
14. Event sharing using public links.

### Nice-to-have after the core prototype

-   Android app release.
-   Offline check-in.
-   Advanced analytics.
-   Promoter/affiliate sales.
-   Seat selection.
-   Wallet passes.
-   Automated WhatsApp messaging.
-   Refund automation.
-   Advanced payout splitting.
-   Recommendations and personalised discovery.
-   Calendar subscription/export.

### Weekend prototype definition of done

A demonstrable end-to-end flow should work: - Organiser signs in. -
Organiser creates an event and ticket type. - Admin approves/publishes
the event. - Public visitor discovers the event and opens its detail
page. - Visitor enters buyer details and completes a test/simulated
purchase. - System issues a QR ticket and displays/sends it. -
Organiser/staff opens the scanner on a phone. - Valid ticket is
accepted. - Scanning the same ticket again is rejected as already used.

Use test credentials and sandbox payment mode. Clearly distinguish
simulated flows from production-ready payment processing. Do not use
real customer payments in an unverified prototype.

------------------------------------------------------------------------

## 12. Market validation plan

Before a public launch, interview 10--15 Yola event organisers/promoters
and aim to secure 2--3 pilot organisers.

Ask: - How are tickets currently sold? - Do attendees pay online,
transfer or pay at the venue? - How are payments verified? - How are
tickets issued? - How is entry controlled? - Have fake payment alerts,
duplicate tickets or overcrowding been problems? - Have they used
existing ticketing platforms? - What did they like or dislike? - Would
they pay a transparent fee per ticket? - What support would they need to
use a new platform?

Validation targets (targets, not existing market facts): - 10--15
organiser conversations. - At least 5 report a meaningful
ticketing/check-in problem. - At least 3 agree to pilot. - At least 2
are willing to use it for their next paid event.

Start with verified organisers and assisted onboarding rather than
unrestricted self-service publishing.

------------------------------------------------------------------------

## 13. Business model hypotheses

Initial revenue options to validate: - Commission on paid tickets. -
Optional paid event promotion later. - Optional event setup or on-site
check-in assistance.

Possible commission experiments: fixed fee, percentage fee or hybrid
fee. These are hypotheses, not final prices. Test organiser willingness
to pay and make the fee payer (organiser or attendee) explicit at
checkout.

Do not hold organiser funds in an informal platform wallet. Confirm the
payment provider's approved settlement, subaccount/split-payment and
compliance options before designing payouts.

------------------------------------------------------------------------

## 14. Branding brief for Claude

### Branding objective

Create a credible, modern and locally relevant event discovery and
ticketing brand for Yola. It should feel welcoming and energetic, but
trustworthy enough for organisers to rely on for paid events and
event-day entry.

### Audience

1.  Young adults and residents in Yola looking for concerts, parties,
    social events, workshops and community activities.
2.  Event organisers, promoters, planners, institutions and venues.
3.  Event staff who need a clear, reliable check-in interface.

### Brand attributes

-   Local and community-connected
-   Trustworthy
-   Energetic
-   Modern
-   Accessible
-   Simple and practical
-   Professional, not overly corporate

### Visual direction

Explore a clean, contemporary digital identity. Consider a distinctive
symbol that can work as an app icon and could subtly reference tickets,
a ticket stub, a calendar, a location pin or a QR/check mark. Avoid
generic clip-art, overly complex cultural motifs or visual stereotypes.
The identity should feel specific to a modern local event platform
without limiting future expansion beyond Yola.

### Deliverables requested from Claude

1.  Three distinct brand directions with rationale.
2.  Suggested name options (do not assume "Yola Tickets" is final).
3.  Logo concept and app icon direction.
4.  Colour palette with HEX values and accessible contrast guidance.
5.  Typography recommendations using accessible web fonts.
6.  Design tokens for colour, spacing, radius, typography and shadows.
7.  Visual direction for attendee discovery screens.
8.  Visual direction for organiser dashboard.
9.  Visual direction for mobile QR scanner states (valid, already used,
    invalid, offline/network error).
10. A compact brand guide and sample UI moodboard.

### UX and visual constraints

-   Design mobile-first.
-   Discovery should make upcoming events and dates easy to scan.
-   Event cards should clearly show flyer, title, date, venue and
    starting price/free status.
-   Calendar should be readable and usable on small screens.
-   Ticket checkout should feel safe and simple.
-   QR scanner feedback must be unmistakable at a glance, including in
    bright/noisy event environments.
-   Use accessible contrast and readable type.
-   Do not make the product look like a generic banking dashboard.
-   Do not invent claims such as "number one in Yola" or imply
    partnerships that do not exist.

------------------------------------------------------------------------

## 15. Open decisions to confirm before production

-   Final product name and domain.
-   Exact reference products and feature walkthroughs with the founders.
-   Organiser verification requirements.
-   Whether ticket fees are paid by organisers or buyers.
-   Payment provider settlement and split-payment approach.
-   Refund and cancellation policy.
-   Required attendee information at checkout.
-   Event approval rules and editing after publication.
-   Email delivery and support process.
-   Privacy policy, terms, data retention and applicable Nigerian
    regulatory obligations.
-   Whether Android is included in the first public pilot or follows the
    web MVP.

------------------------------------------------------------------------

## 16. Product positioning summary

The product is a Yola-first event discovery and ticketing platform.

Attendees can discover events, browse a calendar, share event links and
buy tickets as guests. They receive a unique QR ticket by email and do
not need a platform account.

Organisers create accounts to publish events, configure ticket sales,
monitor attendees and manage entry. Organisers and assigned staff use
ordinary smartphones to scan tickets. No dedicated QR scanner hardware
is required.

The web application and Android application share one backend. The first
milestone is a reliable end-to-end web prototype, designed so the
Android client can be added without rebuilding the core platform.

**Build the essential experience first: publish an event → discover it →
buy a ticket → receive a QR code → scan it at the entrance.**
