import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppLoader } from "@/components/app-loader";
import {
  DashboardHeader,
  type DashboardNotification,
} from "@/features/dashboard/components/dashboard-header";
import { DashboardNavigation } from "@/features/dashboard/components/dashboard-navigation";
import { OrganizerContactForm } from "@/features/dashboard/components/organizer-contact-form";
import { OrganizerPayoutForm } from "@/features/dashboard/components/organizer-payout-form";
import { SubmitEventAction } from "@/features/dashboard/components/submit-event-action";
import { getCreateEventReturnPath } from "@/features/auth/return-path";
import { formatEventDate, formatEventTime } from "@/features/events/date-utils";
import {
  getCurrentUser,
  isPlatformAdmin,
} from "@/server/auth/authorization";
import {
  getOrganizerDashboardData,
  type OrganizerDashboardEvent,
} from "@/server/events/organizer-dashboard";

export const metadata: Metadata = {
  title: "Organizer dashboard",
  description: "Manage your hadu. events and event drafts.",
};

type OrganizerDashboardPageProps = {
  searchParams: Promise<{ continueTo?: string | string[] }>;
};

export default function OrganizerDashboardPage({
  searchParams,
}: OrganizerDashboardPageProps) {
  return (
    <Suspense
      fallback={
        <main>
          <AppLoader
            className="app-loader--screen"
            label="Loading your dashboard"
          />
        </main>
      }
    >
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardContent({
  searchParams,
}: OrganizerDashboardPageProps) {
  await connection();
  const [{ continueTo: requestedContinueTo }, user] = await Promise.all([
    searchParams,
    getCurrentUser(),
  ]);
  if (!user) {
    redirect("/auth/sign-in");
  }

  const continueTo = getCreateEventReturnPath(requestedContinueTo);
  const [dashboard, platformAdmin] = await Promise.all([
    getOrganizerDashboardData(user.id),
    isPlatformAdmin(user.id),
  ]);
  const managedMemberships = dashboard.memberships.filter(
    ({ role }) => role === "owner" || role === "admin",
  );
  const canManageEvents = managedMemberships.length > 0;
  const setupHref = canManageEvents
    ? "#organizer-profile-section"
    : "/create-event";
  const setupNotifications: DashboardNotification[] = [];

  if (
    !canManageEvents ||
    managedMemberships.some(({ organizerContactPhone }) =>
      !organizerContactPhone?.trim(),
    )
  ) {
    setupNotifications.push({
      id: "organizer-phone-setup",
      title: "Set up your phone number",
      detail: canManageEvents
        ? "Add a contact number to prefill it on your event details."
        : "Start creating an event to set up your organizer profile and add its phone number.",
      href: setupHref,
      date: null,
      requiresAction: true,
    });
  }

  if (
    !canManageEvents ||
    managedMemberships.some(({ hasPaystackSubaccount }) => !hasPaystackSubaccount)
  ) {
    setupNotifications.push({
      id: "organizer-payout-setup",
      title: "Set up your payout details",
      detail: canManageEvents
        ? "Add and verify your bank account to receive event payouts."
        : "Start creating an event to set up your organizer profile and add bank details for event payouts.",
      href: setupHref,
      date: null,
      requiresAction: true,
    });
  }

  const notifications: DashboardNotification[] = [
    ...setupNotifications,
    ...dashboard.memberships.flatMap((membership) =>
      ["pending_review", "changes_requested", "rejected"].includes(
        membership.organizerStatus,
      )
        ? [{
            id: `organizer-${membership.organizerId}`,
            title:
              membership.organizerStatus === "pending_review"
                ? "Organizer profile under review"
                : membership.organizerStatus === "changes_requested"
                  ? "Organizer profile needs changes"
                  : "Organizer profile was not approved",
            detail: membership.organizerReviewNote,
            href: "#organizer-profile-section",
            date: null,
            requiresAction: membership.organizerStatus !== "pending_review",
          }]
        : [],
    ),
    ...dashboard.events.flatMap((event) =>
      ["pending_review", "changes_requested", "rejected"].includes(event.status)
        ? [{
            id: `event-${event.id}`,
            title:
              event.status === "pending_review"
                ? `${event.title} is under review`
                : event.status === "changes_requested"
                  ? `Changes requested for ${event.title}`
                  : `${event.title} was not approved`,
            detail: event.reviewNote,
            href:
              event.status === "changes_requested"
                ? `/dashboard/events/${encodeURIComponent(event.id)}/edit`
                : "#events",
            date: event.updatedAt.toISOString(),
            requiresAction: event.status !== "pending_review",
          }]
        : [],
    ),
  ];
  const ticketTypeCount = dashboard.events.reduce(
    (total, event) => total + event.ticketTypeCount,
    0,
  );
  const counts = dashboard.events.reduce(
    (result, event) => {
      result.total += 1;
      if (event.status === "draft") result.drafts += 1;
      if (event.status === "pending_review") result.inReview += 1;
      if (
        event.status === "published" &&
        event.organizerStatus === "verified" &&
        event.startsAt > new Date()
      ) {
        result.upcoming += 1;
      }
      return result;
    },
    { total: 0, drafts: 0, inReview: 0, upcoming: 0 },
  );

  return (
    <div className="organizer-dashboard-layout">
      <DashboardNavigation
        platformAdmin={platformAdmin}
        userName={user.name || "Organizer"}
      />
      <main className="organizer-dashboard-main">
        <div className="dashboard-content">
          <DashboardHeader
            notifications={notifications}
            userId={user.id}
          />
          <header className="dashboard-heading">
            <div>
              <p className="section-kicker">Organizer workspace</p>
              <h1>Welcome, {user.name || "organizer"}.</h1>
              <p>Manage your events and see what needs attention.</p>
            </div>
          </header>

          {continueTo && (
            <aside className="dashboard-resume-notice">
              <div>
                <strong>Your event preview is ready.</strong>
                <span>Continue where you left off to save the draft.</span>
              </div>
              <Link className="button-primary" href={continueTo}>
                Continue event setup
              </Link>
            </aside>
          )}

          {canManageEvents ? (
            <>
              <section aria-label="Event overview" className="dashboard-stats">
                <DashboardStat label="Your events" value={counts.total} />
                <DashboardStat label="Upcoming" value={counts.upcoming} />
                <DashboardStat label="In review" value={counts.inReview} />
                <DashboardStat label="Drafts" value={counts.drafts} />
              </section>

              <section
                aria-labelledby="dashboard-contact-heading"
                className="dashboard-profile-section"
                id="organizer-profile-section"
              >
                <div className="dashboard-section-heading">
                  <div>
                    <p className="section-kicker">Organizer profile</p>
                    <h2 id="dashboard-contact-heading">Contact & payout details</h2>
                  </div>
                  <span>Updates are verified before payout changes</span>
                </div>
                <p className="dashboard-profile-description">
                  Save a phone number for your organizer profile. We’ll prefill
                  it when you create an event, and you can change it for
                  individual events.
                </p>
                <div className="dashboard-profile-grid">
                  {dashboard.memberships
                    .filter(
                      ({ role }) => role === "owner" || role === "admin",
                    )
                    .map((membership) => (
                      <div className="dashboard-organizer-settings" key={membership.organizerId}>
                        <OrganizerContactForm
                          initialPhone={membership.organizerContactPhone}
                          organizerId={membership.organizerId}
                          organizerName={membership.organizerName}
                        />
                        <OrganizerPayoutForm
                          hasPaystackSubaccount={membership.hasPaystackSubaccount}
                          initialAccountLastFour={membership.payoutAccountNumberLastFour}
                          initialAccountName={membership.payoutAccountName}
                          initialBankCode={membership.payoutBankCode}
                          initialBankName={membership.payoutBankName}
                          organizerId={membership.organizerId}
                          organizerName={membership.organizerName}
                        />
                      </div>
                    ))}
                </div>
              </section>

              <section
                aria-label="Organizer insights"
                className="dashboard-insights"
              >
                <article className="dashboard-insight-card dashboard-sales-card">
                  <div className="dashboard-insight-heading">
                    <div>
                      <p className="section-kicker">Performance</p>
                      <h2>Ticket sales analytics</h2>
                    </div>
                    <span className="dashboard-insight-tag">
                      {ticketTypeCount} ticket types
                    </span>
                  </div>
                  <div className="dashboard-chart-empty">
                    <span className="dashboard-chart-mark" aria-hidden="true">
                      ↗
                    </span>
                    <strong>Your sales insights will show up here.</strong>
                    <p>
                      Ticket sales and attendee analytics will appear once
                      online checkout is available.
                    </p>
                  </div>
                </article>
                <article className="dashboard-insight-card dashboard-revenue-card">
                  <p className="section-kicker">Your events</p>
                  <h2>At a glance</h2>
                  <dl>
                    <div>
                      <dt>Event capacity</dt>
                      <dd>
                        {dashboard.events
                          .reduce((total, event) => total + event.ticketCapacity, 0)
                          .toLocaleString("en-NG")}
                      </dd>
                    </div>
                    <div>
                      <dt>Ticket types</dt>
                      <dd>{ticketTypeCount}</dd>
                    </div>
                    <div>
                      <dt>Organizer teams</dt>
                      <dd>{dashboard.memberships.length}</dd>
                    </div>
                  </dl>
                </article>
              </section>

              <section
                aria-labelledby="dashboard-events-heading"
                className="dashboard-events-section"
                id="events"
              >
                <div className="dashboard-section-heading">
                  <div>
                    <p className="section-kicker">Your workspace</p>
                    <h2 id="dashboard-events-heading">Your events</h2>
                  </div>
                  <span>{counts.total} total</span>
                </div>

                {dashboard.events.length > 0 ? (
                  <div className="dashboard-event-list">
                    {dashboard.events.map((event) => (
                      <DashboardEventCard event={event} key={event.id} />
                    ))}
                  </div>
                ) : (
                  <div className="dashboard-empty-state">
                    <span className="dashboard-empty-mark" aria-hidden="true">
                      +
                    </span>
                    <h3>Your next event starts here.</h3>
                    <p>
                      Create a private draft first. You can prepare the details
                      before submitting it for review.
                    </p>
                    <Link className="button-primary" href="/create-event">
                      Create your first event
                    </Link>
                  </div>
                )}
              </section>

              <p className="dashboard-data-note">
                Ticket capacity is configured per event. Sales and attendee
                totals will appear after checkout is available.
              </p>
            </>
          ) : dashboard.memberships.length > 0 ? (
            <section className="dashboard-empty-state">
              <h2>Your event access is limited</h2>
              <p>
                Your current organizer role is{" "}
                {dashboard.memberships[0].role}. Ask an organizer owner or
                admin if you need event-management access.
              </p>
            </section>
          ) : (
            <section className="dashboard-empty-state">
              <h2>Your organizer workspace is ready.</h2>
              <p>
                Start an event draft to create your organizer profile and
                manage your first event here.
              </p>
              <Link className="button-primary" href="/create-event">
                Create your first event
              </Link>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

function DashboardStat({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <article className="dashboard-stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function DashboardEventCard({ event }: { event: OrganizerDashboardEvent }) {
  const startsAt = event.startsAt.toISOString();
  const isLive =
    event.status === "published" &&
    event.organizerStatus === "verified" &&
    event.startsAt > new Date();

  return (
    <article className="dashboard-event-card">
      <div className="dashboard-event-date" aria-hidden="true">
        <strong>
          {new Intl.DateTimeFormat("en-NG", {
            day: "2-digit",
            timeZone: "Africa/Lagos",
          }).format(event.startsAt)}
        </strong>
        <span>
          {new Intl.DateTimeFormat("en-NG", {
            month: "short",
            timeZone: "Africa/Lagos",
          }).format(event.startsAt)}
        </span>
      </div>
      <div className="dashboard-event-main">
        <div className="dashboard-event-title-row">
          <h3>{event.title}</h3>
          <EventStatus status={event.status} />
        </div>
        <p className="dashboard-event-meta">
          {event.category} <span aria-hidden="true">·</span>{" "}
          {formatEventDate(startsAt)} at {formatEventTime(startsAt)}
        </p>
        <p className="dashboard-event-meta">
          {event.venueName}, {event.venueArea}
          <span aria-hidden="true"> · </span>
          {event.organizerName}
        </p>
      </div>
      <div className="dashboard-event-tickets">
        <strong>{event.ticketTypeCount}</strong>
        <span>
          {event.ticketTypeCount === 1 ? "ticket type" : "ticket types"}
        </span>
        <small>{event.ticketCapacity.toLocaleString("en-NG")} capacity</small>
      </div>
      <div className="dashboard-event-actions">
        {event.status === "draft" || event.status === "changes_requested" ? (
          <>
            <Link
              className="dashboard-event-action"
              href={`/dashboard/events/${encodeURIComponent(event.id)}/edit`}
            >
              {event.status === "draft" ? "Edit draft" : "Edit event"}
            </Link>
            <SubmitEventAction eventId={event.id} status={event.status} />
          </>
        ) : isLive ? (
          <Link
            className="dashboard-event-action"
            href={`/events/${encodeURIComponent(event.slug)}`}
          >
            View event
          </Link>
        ) : null}
      </div>
      {event.reviewNote && (
        <p className="dashboard-event-review-note">
          Review note: {event.reviewNote}
        </p>
      )}
    </article>
  );
}

function EventStatus({ status }: { status: OrganizerDashboardEvent["status"] }) {
  return (
    <span className={`dashboard-status dashboard-status-${status}`}>
      {status.replaceAll("_", " ")}
    </span>
  );
}
