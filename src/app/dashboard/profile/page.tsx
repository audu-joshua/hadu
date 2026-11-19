import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { DashboardHeader } from "@/features/dashboard/components/dashboard-header";
import { DashboardNavigation } from "@/features/dashboard/components/dashboard-navigation";
import { OrganizerContactForm } from "@/features/dashboard/components/organizer-contact-form";
import { OrganizerPayoutForm } from "@/features/dashboard/components/organizer-payout-form";
import { buildDashboardNotifications } from "@/features/dashboard/dashboard-notifications";
import { getCurrentUser, isPlatformAdmin } from "@/server/auth/authorization";
import { getOrganizerDashboardData } from "@/server/events/organizer-dashboard";

export const metadata: Metadata = {
  title: "Profile & payouts",
  description: "Manage organizer contact and payout details.",
};

export default async function OrganizerProfilePage() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/auth/sign-in");

  const [dashboard, platformAdmin] = await Promise.all([
    getOrganizerDashboardData(user.id),
    isPlatformAdmin(user.id),
  ]);
  const managedMemberships = dashboard.memberships.filter(
    ({ role }) => role === "owner" || role === "admin",
  );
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
              <p className="section-kicker">Account</p>
              <h1>Profile & payouts</h1>
              <p>Manage the contact and payout details used for your events.</p>
            </div>
          </header>

          {managedMemberships.some(({ organizerStatus }) =>
            ["pending_review", "changes_requested", "rejected"].includes(organizerStatus),
          ) && (
            <section
              aria-labelledby="organizer-status-heading"
              className="dashboard-events-section"
            >
              <div className="dashboard-section-heading">
                <div>
                  <p className="section-kicker">Review updates</p>
                  <h2 id="organizer-status-heading">Organizer status</h2>
                </div>
              </div>
              <div className="dashboard-event-list">
                {managedMemberships
                  .filter(({ organizerStatus }) =>
                    ["pending_review", "changes_requested", "rejected"].includes(organizerStatus),
                  )
                  .map((membership) => (
                    <article
                      className="dashboard-event-card"
                      id={`organizer-status-${membership.organizerId}`}
                      key={membership.organizerId}
                    >
                      <div className="dashboard-event-main">
                        <div className="dashboard-event-title-row">
                          <h3>{membership.organizerName}</h3>
                          <span className={`dashboard-status dashboard-status-${membership.organizerStatus}`}>
                            {membership.organizerStatus.replaceAll("_", " ")}
                          </span>
                        </div>
                        <p className="dashboard-event-review-note">
                          {membership.organizerReviewNote ||
                            (membership.organizerStatus === "pending_review"
                              ? "Your organizer profile is being reviewed."
                              : "Review the organizer details and contact support if you need help.")}
                        </p>
                      </div>
                    </article>
                  ))}
              </div>
            </section>
          )}

          <section
            aria-labelledby="organizer-profile-heading"
            className="dashboard-profile-section"
            id="organizer-profile-section"
          >
            <div className="dashboard-section-heading">
              <div>
                <p className="section-kicker">Organizer profile</p>
                <h2 id="organizer-profile-heading">Contact & payout details</h2>
              </div>
              <span>Updates are verified before payout changes</span>
            </div>
            <p className="dashboard-profile-description">
              Save a phone number for your organizer profile. We’ll prefill it
              when you create an event, and you can change it for individual
              events.
            </p>
            {managedMemberships.length > 0 ? (
              <div className="dashboard-profile-grid">
                {managedMemberships.map((membership) => (
                  <div
                    className="dashboard-organizer-settings"
                    key={membership.organizerId}
                  >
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
            ) : (
              <div className="dashboard-empty-state">
                {dashboard.memberships.length > 0 ? (
                  <>
                    <h3>Organizer settings are managed by an owner or admin.</h3>
                    <p>Ask an organizer owner or admin to update these details.</p>
                  </>
                ) : (
                  <>
                    <h3>Your organizer profile starts with your first event.</h3>
                    <p>Create an event to set up your contact and payout details.</p>
                    <Link className="button-primary" href="/create-event">
                      Create an event
                    </Link>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
