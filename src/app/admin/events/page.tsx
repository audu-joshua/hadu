import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppLoader } from "@/components/app-loader";
import { AdminNavigation } from "@/features/admin/components/admin-navigation";
import { AdminQuickNavigation } from "@/features/admin/components/admin-quick-navigation";
import { EventPoster } from "@/features/events/components/event-poster";
import {
  getAdminEventReviewQueue,
  getAdminReviewCounts,
} from "@/server/admin/review-queue";
import { requirePlatformAdminPageUser } from "@/server/admin/page-access";

export const metadata: Metadata = {
  title: "Event reviews | Platform admin",
  description: "Review submitted Hadu event listings.",
};

export default function AdminEventReviewsPage() {
  return (
    <Suspense
      fallback={
        <main>
          <AppLoader
            className="app-loader--screen"
            label="Loading event reviews"
          />
        </main>
      }
    >
      <AdminEventReviewsContent />
    </Suspense>
  );
}

async function AdminEventReviewsContent() {
  await connection();
  const user = await requirePlatformAdminPageUser();
  const [counts, eventReviews] = await Promise.all([
    getAdminReviewCounts(),
    getAdminEventReviewQueue(),
  ]);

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
          <header className="admin-heading">
            <div>
              <p className="section-kicker">Event moderation</p>
              <h1>Event reviews</h1>
              <p>
                Review the full submission and its ticket details before making
                a decision.
              </p>
            </div>
            <span className="admin-page-count">
              {counts.pendingEventCount} awaiting review
            </span>
          </header>

          {eventReviews.length > 0 ? (
            <div className="admin-event-review-list">
              {eventReviews.map((event) => (
                <Link
                  className="admin-event-review-card"
                  href={`/admin/events/${encodeURIComponent(event.id)}`}
                  key={event.id}
                >
                  <EventPoster
                    className="admin-event-review-poster"
                    event={{
                      title: event.title,
                      posterTheme: event.posterTheme,
                      posterEyebrow: event.posterEyebrow,
                      posterTitle: event.posterTitle,
                      posterImageUrl: event.posterImageUrl,
                    }}
                    badge="Review submission"
                  />
                  <span className="admin-event-review-copy">
                    <span className="section-kicker">
                      {event.organizerName} · {event.organizerSlug}
                    </span>
                    <strong>{event.title}</strong>
                    <span>
                      {event.category} · {formatDate(event.startsAt)} ·{" "}
                      {event.venueName}, {event.venueArea}
                    </span>
                    <span className="admin-event-review-summary">
                      {event.summary}
                    </span>
                    <span className="admin-event-review-submitted">
                      Submitted {formatDate(event.createdAt)}
                    </span>
                    {event.reviewNote && (
                      <span className="admin-previous-note">
                        Previous review: {event.reviewNote}
                      </span>
                    )}
                    <span className="admin-event-review-link-label">
                      Review event details <span aria-hidden="true">→</span>
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="admin-empty-workspace">
              <h2>All caught up</h2>
              <p>There are no event submissions awaiting review.</p>
            </div>
          )}
          {counts.pendingEventCount > eventReviews.length && (
            <p className="admin-list-note">
              Showing the oldest {eventReviews.length} submissions first.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeZone: "Africa/Lagos",
  }).format(value);
}
