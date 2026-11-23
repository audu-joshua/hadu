import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppLoader } from "@/components/app-loader";
import { AdminNavigation } from "@/features/admin/components/admin-navigation";
import { AdminQuickNavigation } from "@/features/admin/components/admin-quick-navigation";
import { PayoutSubaccountForm } from "@/features/admin/components/payout-subaccount-form";
import { ReviewAction } from "@/features/admin/components/review-action";
import {
  getAdminOrganizerReviewQueue,
  getAdminReviewCounts,
} from "@/server/admin/review-queue";
import { requirePlatformAdminPageUser } from "@/server/admin/page-access";
import {
  getPaystackMode,
  isPaystackSubaccountReady,
} from "@/server/payments/paystack-mode";

export const metadata: Metadata = {
  title: "Organizer reviews | Platform admin",
  description: "Review organizer profiles and configure their payout accounts.",
};

export default function AdminOrganizerReviewsPage() {
  return (
    <Suspense
      fallback={
        <main>
          <AppLoader
            className="app-loader--screen"
            label="Loading organizer reviews"
          />
        </main>
      }
    >
      <AdminOrganizerReviewsContent />
    </Suspense>
  );
}

async function AdminOrganizerReviewsContent() {
  await connection();
  const user = await requirePlatformAdminPageUser();
  const [counts, reviewQueue] = await Promise.all([
    getAdminReviewCounts(),
    getAdminOrganizerReviewQueue(),
  ]);

  return (
    <div className="admin-dashboard-layout">
      <AdminNavigation
        activeItem="organizers"
        email={user.email}
        pendingEventCount={counts.pendingEventCount}
        pendingOrganizerCount={counts.pendingOrganizerCount}
        userName={user.name || user.email}
      />
      <main className="admin-main">
        <AdminQuickNavigation activeItem="organizers" />
        <div className="admin-content">
          <header className="admin-heading">
            <div>
              <p className="section-kicker">Organizer verification</p>
              <h1>Organizer reviews</h1>
              <p>
                Verify organizer profiles, then map their verified Paystack
                subaccounts before enabling paid ticket sales.
              </p>
            </div>
            <span className="admin-page-count">
              {counts.pendingOrganizerCount} awaiting verification
            </span>
          </header>

          <section
            aria-labelledby="pending-organizers-heading"
            className="admin-workspace-section"
          >
            <div className="admin-section-heading">
              <div>
                <p className="section-kicker">Verification queue</p>
                <h2 id="pending-organizers-heading">Pending organizers</h2>
              </div>
              <span>{reviewQueue.pendingOrganizers.length} shown</span>
            </div>
            {reviewQueue.pendingOrganizers.length > 0 ? (
              <div className="admin-review-list">
                {reviewQueue.pendingOrganizers.map((organizer) => (
                  <article className="admin-review-card" key={organizer.id}>
                    <div className="admin-review-card-heading">
                      <div>
                        <p className="section-kicker">{organizer.slug}</p>
                        <h3>{organizer.displayName}</h3>
                      </div>
                      <span className="admin-review-status">
                        Awaiting verification
                      </span>
                    </div>
                    <p className="admin-review-meta">
                      Submitted {formatDate(organizer.createdAt)}
                      {organizer.contactPhone
                        ? ` · ${organizer.contactPhone}`
                        : " · No contact phone saved"}
                    </p>
                    {organizer.reviewNote && (
                      <p className="admin-previous-note">
                        Previous review: {organizer.reviewNote}
                      </p>
                    )}
                    <ReviewAction
                      targetId={organizer.id}
                      targetType="organizer"
                    />
                  </article>
                ))}
              </div>
            ) : (
              <div className="admin-empty-workspace">
                <h3>No pending organizers</h3>
                <p>There are no organizer profiles awaiting verification.</p>
              </div>
            )}
          </section>

          <section
            aria-labelledby="payout-setup-heading"
            className="admin-workspace-section"
          >
            <div className="admin-section-heading">
              <div>
                <p className="section-kicker">Paystack configuration</p>
                <h2 id="payout-setup-heading">Verified organizers</h2>
              </div>
              <span>{reviewQueue.verifiedOrganizers.length} shown</span>
            </div>
            <p className="admin-workspace-intro">
              Assign a Paystack-managed subaccount to each verified organizer.
              Hadu does not collect bank details or Paystack secret keys.
            </p>
            {reviewQueue.verifiedOrganizers.length > 0 ? (
              <div className="admin-payout-organizer-list">
                {reviewQueue.verifiedOrganizers.map((organizer) => {
                  const payoutConfigured = isPaystackSubaccountReady(
                    organizer.paystackSubaccountCode,
                    organizer.paystackSubaccountMode,
                    getPaystackMode(process.env.VERCEL_ENV),
                  );
                  return (
                    <article
                      className="admin-payout-organizer-card"
                      key={organizer.id}
                    >
                      <div className="admin-review-card-heading">
                        <div>
                          <p className="section-kicker">{organizer.slug}</p>
                          <h3>{organizer.displayName}</h3>
                        </div>
                        <span
                          className={`admin-payout-status${payoutConfigured ? " is-configured" : ""}`}
                        >
                          {payoutConfigured
                            ? "Payout configured"
                            : "Payout setup required"}
                        </span>
                      </div>
                      <p className="admin-review-meta">
                        {organizer.contactPhone || "No contact phone saved"} ·
                        joined {formatDate(organizer.createdAt)}
                      </p>
                      <PayoutSubaccountForm
                        organizerId={organizer.id}
                        organizerName={organizer.displayName}
                        subaccountCode={organizer.paystackSubaccountCode}
                      />
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="admin-empty-workspace">
                <h3>No verified organizers yet</h3>
                <p>
                  Verified organizers will appear here for payout configuration.
                </p>
              </div>
            )}
          </section>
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
