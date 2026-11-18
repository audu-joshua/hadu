import type { OrganizerDashboardData } from "@/server/events/organizer-dashboard";

export type DashboardNotification = {
  id: string;
  title: string;
  detail: string | null;
  href: string;
  date: string | null;
  requiresAction: boolean;
};

export function buildDashboardNotifications(
  dashboard: OrganizerDashboardData,
  onDashboardPage = true,
): DashboardNotification[] {
  const managedMemberships = dashboard.memberships.filter(
    ({ role }) => role === "owner" || role === "admin",
  );
  const canManageEvents = managedMemberships.length > 0;
  const dashboardAnchor = (anchor: string) =>
    `${onDashboardPage ? "" : "/dashboard"}#${anchor}`;
  const setupHref = canManageEvents
    ? dashboardAnchor("organizer-profile-section")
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
        ? "Verify your payout account in this Paystack environment to enable paid ticket checkout."
        : "Start creating an event to set up your organizer profile and add bank details for event payouts.",
      href: setupHref,
      date: null,
      requiresAction: true,
    });
  }

  return [
    ...setupNotifications,
    ...dashboard.memberships.flatMap((membership) =>
      ["pending_review", "changes_requested", "rejected"].includes(
        membership.organizerStatus,
      )
        ? [
            {
              id: `organizer-${membership.organizerId}`,
              title:
                membership.organizerStatus === "pending_review"
                  ? "Organizer profile under review"
                  : membership.organizerStatus === "changes_requested"
                    ? "Organizer profile needs changes"
                    : "Organizer profile was not approved",
              detail: membership.organizerReviewNote,
              href: dashboardAnchor("organizer-profile-section"),
              date: null,
              requiresAction: membership.organizerStatus !== "pending_review",
            },
          ]
        : [],
    ),
    ...dashboard.events.flatMap((event) =>
      ["pending_review", "changes_requested", "rejected"].includes(event.status)
        ? [
            {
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
                  : dashboardAnchor("events"),
              date: event.updatedAt.toISOString(),
              requiresAction: event.status !== "pending_review",
            },
          ]
        : [],
    ),
  ];
}
