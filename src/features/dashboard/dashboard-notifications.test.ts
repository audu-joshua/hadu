import assert from "node:assert/strict";
import { test } from "node:test";
import type { OrganizerMembershipSummary } from "@/server/auth/authorization";
import type { OrganizerDashboardData } from "@/server/events/organizer-dashboard";
import { buildDashboardNotifications } from "./dashboard-notifications";

function createMembership(
  overrides: Partial<OrganizerMembershipSummary> = {},
): OrganizerMembershipSummary {
  return {
    organizerId: "organizer-1",
    organizerSlug: "organizer",
    organizerName: "Hadu Events",
    organizerContactPhone: null,
    organizerStatus: "verified",
    organizerReviewNote: null,
    payoutBankName: null,
    payoutBankCode: null,
    payoutAccountName: null,
    payoutAccountNumberLastFour: null,
    hasPaystackSubaccount: false,
    role: "owner",
    ...overrides,
  };
}

test("sends organizer phone and payout setup notifications to profile settings", () => {
  const dashboard: OrganizerDashboardData = {
    memberships: [createMembership()],
    events: [],
  };

  const notifications = buildDashboardNotifications(dashboard);

  assert.equal(notifications[0].href, "/dashboard/profile");
  assert.equal(notifications[1].href, "/dashboard/profile");
});

test("sends organizer review notifications to the matching status", () => {
  const dashboard: OrganizerDashboardData = {
    memberships: [
      createMembership({
        organizerStatus: "changes_requested",
        organizerReviewNote: "Update the organizer details.",
      }),
    ],
    events: [],
  };

  const notification = buildDashboardNotifications(dashboard).find(
    ({ id }) => id === "organizer-organizer-1",
  );

  assert.equal(
    notification?.href,
    "/dashboard/profile#organizer-status-organizer-1",
  );
});

test("sends event review notifications to the event that needs attention", () => {
  const dashboard: OrganizerDashboardData = {
    memberships: [createMembership({ organizerContactPhone: "08012345678" })],
    events: [{
      id: "event-1",
      slug: "event",
      title: "Community event",
      category: "Community",
      startsAt: new Date("2026-12-01T10:00:00.000Z"),
      venueName: "Hall",
      venueArea: "Lagos",
      status: "changes_requested",
      reviewNote: "Please update the event details.",
      updatedAt: new Date("2026-11-18T10:00:00.000Z"),
      organizerName: "Hadu Events",
      organizerStatus: "verified",
      ticketTypeCount: 1,
      ticketCapacity: 100,
    }],
  };

  const notification = buildDashboardNotifications(dashboard, false).find(
    ({ id }) => id === "event-event-1",
  );

  assert.equal(
    notification?.href,
    "/dashboard/events/event-1/edit",
  );
});
