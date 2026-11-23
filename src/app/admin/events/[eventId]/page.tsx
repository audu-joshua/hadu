import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { AppLoader } from "@/components/app-loader";
import { AdminNavigation } from "@/features/admin/components/admin-navigation";
import { AdminQuickNavigation } from "@/features/admin/components/admin-quick-navigation";
import { ReviewAction } from "@/features/admin/components/review-action";
import { EventPoster } from "@/features/events/components/event-poster";
import {
  formatEventDate,
  formatEventTime,
  formatNaira,
} from "@/features/events/date-utils";
import {
  getAdminEventReviewDetail,
  getAdminReviewCounts,
} from "@/server/admin/review-queue";
import { requirePlatformAdminPageUser } from "@/server/admin/page-access";

type AdminEventReviewDetailPageProps = {
  params: Promise<{ eventId: string }>;
};

export const metadata: Metadata = {
  title: "Event review details | Platform admin",
  description: "Inspect an event submission and its ticket setup.",
};

export default function AdminEventReviewDetailPage({
  params,
}: AdminEventReviewDetailPageProps) {
  return (
    <Suspense
      fallback={
        <main>
          <AppLoader
            className="app-loader--screen"
            label="Loading event review details"
          />
        </main>
      }
    >
      <AdminEventReviewDetailContent params={params} />
    </Suspense>
  );
}

async function AdminEventReviewDetailContent({
  params,
}: AdminEventReviewDetailPageProps) {
  await connection();
  const user = await requirePlatformAdminPageUser();
  const { eventId } = await params;
  if (!isUuid(eventId)) {
    notFound();
  }

  const [counts, event] = await Promise.all([
    getAdminReviewCounts(),
    getAdminEventReviewDetail(eventId),
  ]);
  if (!event) {
    notFound();
  }

  return (
    <div className="admin-dashboard-layout">
      <AdminNavigation
        activeItem="events"
        email={user.email}
        pendingEventCount={counts.pendingEventCount}
        pendingOrganizerCount={counts.pendingOrganizerCount}
        userName={user.name || user.email}
      />
      <main className="admin-main">
        <AdminQuickNavigation activeItem="events" />
        <div className="admin-content">
          <Link className="admin-back-link" href="/admin/events">
            <span aria-hidden="true">‹</span> Back to event reviews
          </Link>

          <header className="admin-heading admin-event-detail-heading">
            <div>
              <p className="section-kicker">
                {event.organizerName} · {event.organizerSlug}
              </p>
              <h1>{event.title}</h1>
              <p>
                Submitted {formatDateTime(event.createdAt)} ·{" "}
                {formatStatus(event.status)}
              </p>
            </div>
            <span
              className={`admin-review-status${event.status === "pending_review" ? "" : " is-reviewed"}`}
            >
              {formatStatus(event.status)}
            </span>
          </header>

          <div className="admin-event-detail-grid">
            <div className="admin-event-detail-main">
              <EventPoster
                className="admin-event-detail-poster"
                event={{
                  title: event.title,
                  posterTheme: event.posterTheme,
                  posterEyebrow: event.posterEyebrow,
                  posterTitle: event.posterTitle,
                  posterImageUrl: event.posterImageUrl,
                }}
                badge="Submitted event"
              />

              <section className="admin-detail-panel">
                <div className="admin-detail-panel-heading">
                  <div>
                    <p className="section-kicker">Submitted information</p>
                    <h2>Event details</h2>
                  </div>
                  <span>{event.category}</span>
                </div>
                <p className="admin-event-summary">{event.summary}</p>
                <p className="admin-event-description">{event.description}</p>
                <dl className="admin-event-facts">
                  <Fact label="Starts">
                    {formatEventDate(event.startsAt.toISOString())} ·{" "}
                    {formatEventTime(event.startsAt.toISOString())}
                  </Fact>
                  {event.endsAt && (
                    <Fact label="Ends">
                      {formatEventDate(event.endsAt.toISOString())} ·{" "}
                      {formatEventTime(event.endsAt.toISOString())}
                    </Fact>
                  )}
                  <Fact label="Venue">
                    {event.venueName}, {event.venueArea}, Yola
                  </Fact>
                  {event.contactEmail && (
                    <Fact label="Contact email">
                      <a href={`mailto:${event.contactEmail}`}>
                        {event.contactEmail}
                      </a>
                    </Fact>
                  )}
                  {event.contactPhone && (
                    <Fact label="Contact phone">
                      <a href={`tel:${event.contactPhone}`}>
                        {event.contactPhone}
                      </a>
                    </Fact>
                  )}
                  <Fact label="Organizer status">
                    {formatStatus(event.organizerStatus)}
                  </Fact>
                  <Fact label="Event reference">
                    <code>{event.id}</code>
                  </Fact>
                </dl>
                {event.reviewNote && (
                  <p className="admin-previous-note">
                    Previous review: {event.reviewNote}
                  </p>
                )}
              </section>

              <section className="admin-detail-panel">
                <div className="admin-detail-panel-heading">
                  <div>
                    <p className="section-kicker">Inventory and limits</p>
                    <h2>Ticket types</h2>
                  </div>
                  <span>{event.ticketTypes.length} types</span>
                </div>
                {event.ticketTypes.length > 0 ? (
                  <div className="admin-ticket-review-list">
                    {event.ticketTypes.map((ticket) => (
                      <article
                        className="admin-ticket-review-card"
                        key={ticket.id}
                      >
                        <div>
                          <h3>{ticket.name}</h3>
                          <strong>
                            {ticket.priceNgn === 0
                              ? "Free"
                              : formatNaira(ticket.priceNgn)}
                          </strong>
                        </div>
                        <dl>
                          <Fact label="Capacity">
                            {ticket.quantity.toLocaleString("en-NG")}
                          </Fact>
                          <Fact label="Sold / reserved">
                            {ticket.soldQuantity.toLocaleString("en-NG")} /{" "}
                            {ticket.reservedQuantity.toLocaleString("en-NG")}
                          </Fact>
                          <Fact label="Available">
                            {ticket.availableQuantity.toLocaleString("en-NG")}
                          </Fact>
                          <Fact label="Per order">
                            {ticket.minPerOrder}–{ticket.maxPerOrder}
                          </Fact>
                          {(ticket.salesStartAt || ticket.salesEndAt) && (
                            <Fact label="Sales window">
                              {ticket.salesStartAt
                                ? formatDateTime(ticket.salesStartAt)
                                : "Immediately"}
                              {" – "}
                              {ticket.salesEndAt
                                ? formatDateTime(ticket.salesEndAt)
                                : "Until event"}
                            </Fact>
                          )}
                        </dl>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="admin-detail-empty">
                    No ticket types were included with this submission.
                  </p>
                )}
              </section>
            </div>

            <aside className="admin-event-review-action-panel">
              <p className="section-kicker">Review decision</p>
              {event.status === "pending_review" ? (
                <>
                  <h2>Review this submission</h2>
                  <p>
                    Approving publishes the event, subject to organizer
                    verification. Request changes or reject with a note.
                  </p>
                  <ReviewAction targetId={event.id} targetType="event" />
                </>
              ) : (
                <>
                  <h2>Already reviewed</h2>
                  <p>This event is no longer waiting for a decision.</p>
                  <Link className="button-secondary" href="/admin/events">
                    Return to event reviews
                  </Link>
                </>
              )}
              <p className="admin-detail-timestamp">
                Last updated {formatDateTime(event.updatedAt)}
              </p>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(value);
}

function formatStatus(value: string) {
  return value.replaceAll("_", " ");
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}
