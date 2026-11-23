import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppLoader } from "@/components/app-loader";
import { AdminNavigation } from "@/features/admin/components/admin-navigation";
import { AdminQuickNavigation } from "@/features/admin/components/admin-quick-navigation";
import { EventManagementActions } from "@/features/admin/components/event-management-actions";
import {
  getAdminManagedEvents,
} from "@/server/admin/event-management";
import { getAdminReviewCounts } from "@/server/admin/review-queue";
import { requirePlatformAdminPageUser } from "@/server/admin/page-access";

export const metadata: Metadata = {
  title: "Manage events | Platform admin",
  description: "Edit, pause, resume, and safely delete Hadu events.",
};

export default function AdminManageEventsPage() {
  return (
    <Suspense
      fallback={
        <main>
          <AppLoader
            className="app-loader--screen"
            label="Loading event management"
          />
        </main>
      }
    >
      <AdminManageEventsContent />
    </Suspense>
  );
}

async function AdminManageEventsContent() {
  await connection();
  const user = await requirePlatformAdminPageUser();
  const [counts, events] = await Promise.all([
    getAdminReviewCounts(),
    getAdminManagedEvents(),
  ]);

  return (
    <div className="admin-dashboard-layout">
      <AdminNavigation
        activeItem="manage-events"
        email={user.email}
        pendingEventCount={counts.pendingEventCount}
        pendingOrganizerCount={counts.pendingOrganizerCount}
        userName={user.name || user.email}
      />
      <main className="admin-main">
        <AdminQuickNavigation activeItem="manage-events" />
        <div className="admin-content">
          <header className="admin-heading">
            <div>
              <p className="section-kicker">Event operations</p>
              <h1>Manage events</h1>
              <p>
                Edit event details, pause public listings, or remove events
                without order history.
              </p>
            </div>
            <span className="admin-page-count">
              {events.length} {events.length === 1 ? "event" : "events"}
            </span>
          </header>

          {events.length > 0 ? (
            <div className="admin-managed-event-list">
              {events.map((event) => (
                <article className="admin-managed-event-card" key={event.id}>
                  <div className="admin-managed-event-copy">
                    <div className="admin-managed-event-meta">
                      <span className={`admin-event-status is-${event.status}`}>
                        {formatStatus(event.status)}
                      </span>
                      <span>{event.organizerName}</span>
                    </div>
                    <h2>{event.title}</h2>
                    <p>
                      {event.category} · {formatDate(event.startsAt)}
                    </p>
                    <p className="admin-managed-event-reference">
                      {event.orderCount.toLocaleString("en-NG")}{" "}
                      {event.orderCount === 1 ? "order" : "orders"} · Updated{" "}
                      {formatDate(event.updatedAt)}
                    </p>
                  </div>
                  <div className="admin-managed-event-controls">
                    <Link
                      className="button-secondary"
                      href={`/admin/manage-events/${encodeURIComponent(event.id)}`}
                    >
                      Edit event
                    </Link>
                    <EventManagementActions
                      eventId={event.id}
                      eventTitle={event.title}
                      orderCount={event.orderCount}
                      status={event.status}
                    />
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="admin-empty-workspace">
              <h2>No events yet</h2>
              <p>Events will appear here after organizers create them.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeZone: "Africa/Lagos",
  }).format(value);
}
