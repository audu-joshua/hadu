import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppLoader } from "@/components/app-loader";
import { DashboardHeader } from "@/features/dashboard/components/dashboard-header";
import { DashboardNavigation } from "@/features/dashboard/components/dashboard-navigation";
import { TicketScanner } from "@/features/dashboard/components/ticket-scanner";
import {
  TicketAttendeeSearch,
  TicketFilterControls,
} from "@/features/dashboard/components/ticket-list-controls";
import { buildDashboardNotifications } from "@/features/dashboard/dashboard-notifications";
import { formatEventDate, formatEventTime } from "@/features/events/date-utils";
import type { TicketListFilter } from "@/server/events/organizer-ticketing";
import {
  getOrganizerTicketEvents,
  getOrganizerTicketPageData,
} from "@/server/events/organizer-ticketing";
import {
  getCurrentUser,
  isPlatformAdmin,
} from "@/server/auth/authorization";
import { getOrganizerDashboardData } from "@/server/events/organizer-dashboard";

export const metadata: Metadata = {
  title: "Tickets & check-in",
  description: "Manage ticket check-in for your published events.",
};

type TicketPageProps = {
  searchParams: Promise<{
    eventId?: string | string[];
    page?: string | string[];
    q?: string | string[];
    status?: string | string[];
  }>;
};

export default function OrganizerTicketsPage({
  searchParams,
}: TicketPageProps) {
  return (
    <Suspense
      fallback={
        <main>
          <AppLoader
            className="app-loader--screen"
            label="Loading tickets"
          />
        </main>
      }
    >
      <TicketsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function TicketsContent({ searchParams }: TicketPageProps) {
  await connection();
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);

  if (!user) {
    redirect("/auth/sign-in");
  }

  const requestedEventId = getQueryValue(params.eventId);
  const filter = parseTicketFilter(getQueryValue(params.status));
  const search = getQueryValue(params.q).trim().slice(0, 120);
  const requestedPage = Number(getQueryValue(params.page));
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;
  const [dashboard, platformAdmin, ticketEvents] = await Promise.all([
    getOrganizerDashboardData(user.id),
    isPlatformAdmin(user.id),
    getOrganizerTicketEvents(user.id),
  ]);
  const selectedEvent =
    ticketEvents.find(({ id }) => id === requestedEventId) ?? ticketEvents[0];
  const ticketData = selectedEvent
    ? await getOrganizerTicketPageData({
        userId: user.id,
        eventId: selectedEvent.id,
        filter,
        page,
        search,
      })
    : null;
  const notifications = buildDashboardNotifications(dashboard, false);

  return (
    <div className="organizer-dashboard-layout">
      <DashboardNavigation
        platformAdmin={platformAdmin}
        userName={user.name || "Organizer"}
      />
      <main className="organizer-dashboard-main">
        <div className="dashboard-content">
          <DashboardHeader notifications={notifications} userId={user.id} />
          <header className="dashboard-heading">
            <div>
              <p className="section-kicker">Organizer workspace</p>
              <h1>Tickets & check-in</h1>
              <p>Find attendee tickets and check guests in at the door.</p>
            </div>
            {selectedEvent && (
              <div className="dashboard-heading-actions">
                <TicketScanner eventId={selectedEvent.id} />
              </div>
            )}
          </header>

          {ticketEvents.length > 0 ? (
            <>
              <TicketFilterControls
                eventId={selectedEvent?.id ?? ""}
                events={ticketEvents}
                filter={filter}
                search={search}
              />

              {ticketData ? (
                <>
                  <section
                    aria-label="Selected event ticket summary"
                    className="ticket-event-summary"
                  >
                    <div className="ticket-event-summary-copy">
                      <p className="section-kicker">Selected event</p>
                      <h2>{ticketData.event.title}</h2>
                      <p>
                        {formatEventDate(ticketData.event.startsAt.toISOString())}
                        {" · "}
                        {formatEventTime(ticketData.event.startsAt.toISOString())}
                        {" · "}
                        {ticketData.event.venueName},{" "}
                        {ticketData.event.venueArea}
                      </p>
                    </div>
                    <div className="ticket-event-stat">
                      <span>Tickets issued</span>
                      <strong>{selectedEvent.soldCount.toLocaleString("en-NG")}</strong>
                    </div>
                    <div className="ticket-event-stat">
                      <span>Checked in</span>
                      <strong>
                        {selectedEvent.checkedInCount.toLocaleString("en-NG")}
                      </strong>
                    </div>
                    <div className="ticket-event-stat">
                      <span>Remaining</span>
                      <strong>
                        {Math.max(
                          0,
                          selectedEvent.soldCount - selectedEvent.checkedInCount,
                        ).toLocaleString("en-NG")}
                      </strong>
                    </div>
                  </section>

                  <div className="ticket-workspace-grid">
                    <section
                      aria-labelledby="ticket-list-heading"
                      className="ticket-list-card"
                    >
                      <div className="ticket-list-heading">
                        <div>
                          <p className="section-kicker">Attendees</p>
                          <h2 id="ticket-list-heading">Ticket list</h2>
                        </div>
                        <div className="ticket-list-tools">
                          <TicketAttendeeSearch
                            eventId={ticketData.event.id}
                            filter={filter}
                            initialSearch={search}
                            key={`${ticketData.event.id}:${filter}:${search}`}
                          />
                          <span>
                            {ticketData.total.toLocaleString("en-NG")} results
                          </span>
                          <a
                            className="ticket-export-button"
                            href={buildAttendeeExportHref({
                              eventId: ticketData.event.id,
                              filter,
                              search,
                            })}
                          >
                            Download Excel
                          </a>
                        </div>
                      </div>

                      {ticketData.tickets.length > 0 ? (
                        <div className="ticket-table-scroll">
                          <table className="ticket-table">
                            <thead>
                              <tr>
                                <th scope="col">Attendee</th>
                                <th scope="col">Email</th>
                                <th scope="col">Phone</th>
                                <th scope="col">Ticket</th>
                                <th scope="col">Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {ticketData.tickets.map((ticket) => (
                                <tr key={ticket.id}>
                                  <td>
                                    <strong>{ticket.buyerName}</strong>
                                    <span>
                                      {formatEventDate(ticket.createdAt.toISOString())}
                                    </span>
                                  </td>
                                  <td>
                                    <a href={`mailto:${ticket.buyerEmail}`}>
                                      {ticket.buyerEmail}
                                    </a>
                                  </td>
                                  <td>
                                    {ticket.buyerPhone ? (
                                      <a href={`tel:${ticket.buyerPhone}`}>
                                        {ticket.buyerPhone}
                                      </a>
                                    ) : (
                                      "—"
                                    )}
                                  </td>
                                  <td>{ticket.ticketName}</td>
                                  <td>
                                    <span
                                      className={`ticket-status is-${ticket.status}`}
                                    >
                                      {formatTicketStatus(ticket.status)}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="ticket-list-empty">
                          <strong>No tickets match these filters.</strong>
                          <span>
                            Try another search or choose a different ticket status.
                          </span>
                        </div>
                      )}

                      {ticketData.pageCount > 1 && (
                        <nav
                          aria-label="Ticket list pages"
                          className="ticket-pagination"
                        >
                          <span>
                            Page {ticketData.page} of {ticketData.pageCount}
                          </span>
                          <div>
                            {ticketData.page > 1 && (
                              <Link
                                href={buildTicketPageHref({
                                  eventId: ticketData.event.id,
                                  filter,
                                  search,
                                  page: ticketData.page - 1,
                                })}
                              >
                                Previous
                              </Link>
                            )}
                            {ticketData.page < ticketData.pageCount && (
                              <Link
                                href={buildTicketPageHref({
                                  eventId: ticketData.event.id,
                                  filter,
                                  search,
                                  page: ticketData.page + 1,
                                })}
                              >
                                Next
                              </Link>
                            )}
                          </div>
                        </nav>
                      )}
                    </section>
                  </div>
                </>
              ) : (
                <section className="dashboard-empty-state">
                  <h2>Tickets are not available for this event.</h2>
                  <p>
                    Choose a published event you can manage to view its ticket
                    check-in list.
                  </p>
                </section>
              )}
            </>
          ) : (
            <section className="dashboard-empty-state">
              <h2>No published events to check in yet.</h2>
              <p>
                Tickets and attendee check-in will appear here after one of your
                events is published and online tickets are issued.
              </p>
              <Link className="button-secondary" href="/dashboard">
                Return to dashboard
              </Link>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

function getQueryValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function parseTicketFilter(value: string): TicketListFilter {
  return value === "valid" || value === "checked_in" || value === "void"
    ? value
    : "all";
}

function formatTicketStatus(
  status: "pending" | "valid" | "checked_in" | "void",
) {
  if (status === "pending") {
    return "Pending";
  }
  if (status === "checked_in") {
    return "Checked in";
  }
  if (status === "void") {
    return "Voided";
  }
  return "Ready";
}

function buildTicketPageHref({
  eventId,
  filter,
  search,
  page,
}: {
  eventId: string;
  filter: TicketListFilter;
  search: string;
  page: number;
}) {
  const query = new URLSearchParams({
    eventId,
    status: filter,
    page: String(page),
  });
  if (search) {
    query.set("q", search);
  }
  return `/dashboard/tickets?${query.toString()}`;
}

function buildAttendeeExportHref({
  eventId,
  filter,
  search,
}: {
  eventId: string;
  filter: TicketListFilter;
  search: string;
}) {
  const query = new URLSearchParams();
  if (filter !== "all") {
    query.set("status", filter);
  }
  if (search) {
    query.set("q", search);
  }
  return `/api/v1/organizer/events/${encodeURIComponent(eventId)}/attendees/export?${query.toString()}`;
}
