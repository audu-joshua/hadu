import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppLoader } from "@/components/app-loader";
import { AdminEventEditor } from "@/features/admin/components/admin-event-editor";
import { AdminNavigation } from "@/features/admin/components/admin-navigation";
import { AdminQuickNavigation } from "@/features/admin/components/admin-quick-navigation";
import {
  getAdminManagedEventForEdit,
} from "@/server/admin/event-management";
import { getAdminReviewCounts } from "@/server/admin/review-queue";
import { requirePlatformAdminPageUser } from "@/server/admin/page-access";

type AdminManageEventPageProps = {
  params: Promise<{ eventId: string }>;
};

export const metadata: Metadata = {
  title: "Edit event | Platform admin",
  description: "Edit an event and its ticket setup.",
};

export default function AdminManageEventPage({
  params,
}: AdminManageEventPageProps) {
  return (
    <Suspense
      fallback={
        <main>
          <AppLoader
            className="app-loader--screen"
            label="Loading event editor"
          />
        </main>
      }
    >
      <AdminManageEventContent params={params} />
    </Suspense>
  );
}

async function AdminManageEventContent({ params }: AdminManageEventPageProps) {
  await connection();
  const user = await requirePlatformAdminPageUser();
  const { eventId } = await params;
  if (!isUuid(eventId)) {
    notFound();
  }

  const [counts, managedEvent] = await Promise.all([
    getAdminReviewCounts(),
    getAdminManagedEventForEdit(eventId),
  ]);
  if (!managedEvent) {
    notFound();
  }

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
          <Link className="admin-back-link" href="/admin/manage-events">
            <span aria-hidden="true">‹</span> Back to event management
          </Link>
          <header className="admin-heading">
            <div>
              <p className="section-kicker">
                {managedEvent.event.organizerName} · Event management
              </p>
              <h1>Edit {managedEvent.event.title}</h1>
              <p>
                Update the event listing and ticket setup. Existing orders and
                ticket inventory are protected.
              </p>
            </div>
          </header>
          <AdminEventEditor
            event={managedEvent.event}
            ticketTypes={managedEvent.ticketTypes}
          />
        </div>
      </main>
    </div>
  );
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}
