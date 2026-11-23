import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppLoader } from "@/components/app-loader";
import { AdminNavigation } from "@/features/admin/components/admin-navigation";
import { AdminQuickNavigation } from "@/features/admin/components/admin-quick-navigation";
import {
  getAdminDashboardOverview,
  getAdminRecentActions,
  getAdminReviewCounts,
} from "@/server/admin/review-queue";
import { requirePlatformAdminPageUser } from "@/server/admin/page-access";

export const metadata: Metadata = {
  title: "Platform admin",
  description: "Manage hadu. event reviews and platform activity.",
};

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <main>
          <AppLoader
            className="app-loader--screen"
            label="Loading platform administration"
          />
        </main>
      }
    >
      <AdminPageContent />
    </Suspense>
  );
}

async function AdminPageContent() {
  await connection();
  const user = await requirePlatformAdminPageUser();

  const [reviewCounts, recentActions, overview] = await Promise.all([
    getAdminReviewCounts(),
    getAdminRecentActions(),
    getAdminDashboardOverview(),
  ]);
  const userName = user.name || user.email;

  return (
    <div className="admin-dashboard-layout">
      <AdminNavigation
        activeItem="overview"
        email={user.email}
        pendingEventCount={reviewCounts.pendingEventCount}
        pendingOrganizerCount={reviewCounts.pendingOrganizerCount}
        userName={userName}
      />
      <main className="admin-main">
        <AdminQuickNavigation activeItem="overview" />
        <div className="admin-content">
          <header className="admin-heading" id="overview">
            <div>
              <p className="section-kicker">Platform administration</p>
              <h1>Platform overview</h1>
              <p>
                A live view of Hadu&apos;s event activity, pending checks, and
                paid ticket orders.
              </p>
            </div>
            <Link className="admin-heading-link" href="/">
              View public site <span aria-hidden="true">↗</span>
            </Link>
          </header>

          <section aria-label="Platform at a glance" className="admin-kpi-grid">
            <DashboardStat
              detail="Oldest submissions are reviewed first"
              label="Events awaiting review"
              tone="teal"
              value={formatCount(reviewCounts.pendingEventCount)}
            />
            <DashboardStat
              detail="Organizer profiles needing a decision"
              label="Organizers to verify"
              tone="gold"
              value={formatCount(reviewCounts.pendingOrganizerCount)}
            />
            <DashboardStat
              detail="Published and scheduled to take place"
              label="Upcoming live events"
              tone="navy"
              value={formatCount(overview.activeEventCount)}
            />
            <DashboardStat
              detail="Approved and not marked as sample data"
              label="Verified organizers"
              tone="green"
              value={formatCount(overview.verifiedOrganizerCount)}
            />
            <DashboardStat
              detail={
                overview.unknownProviderFeeOrderCount > 0
                  ? `Excludes ${formatCount(overview.unknownProviderFeeOrderCount)} orders with unknown fees`
                  : "5% share after Paystack costs"
              }
              label="Net commission earned"
              tone="teal"
              value={formatNaira(overview.netCommissionKobo)}
            />
          </section>

          <section aria-label="Ticket sales overview" className="admin-insights">
            <article className="admin-panel admin-sales-panel">
              <div className="admin-panel-heading">
                <div>
                  <p className="section-kicker">Performance</p>
                  <h2>Paid ticket value</h2>
                </div>
                <span className="admin-panel-period">Last 6 months</span>
              </div>
              <div className="admin-sales-summary">
                <strong>{formatNaira(overview.paidTicketValueKobo)}</strong>
                <span>
                  {formatCount(overview.paidOrderCount)} paid{" "}
                  {overview.paidOrderCount === 1 ? "order" : "orders"} all-time
                </span>
              </div>
              <dl className="admin-commission-breakdown">
                <div>
                  <dt>Gross Hadu share</dt>
                  <dd>{formatNaira(overview.grossCommissionKobo)}</dd>
                </div>
                <div>
                  <dt>Paystack processing fees</dt>
                  <dd>−{formatNaira(overview.paystackFeesKobo)}</dd>
                </div>
                <div>
                  <dt>Net commission</dt>
                  <dd>{formatNaira(overview.netCommissionKobo)}</dd>
                </div>
              </dl>
              {overview.monthlySales.some((month) => month.orderCount > 0) ? (
                <MonthlySalesChart monthlySales={overview.monthlySales} />
              ) : (
                <div className="admin-chart-empty">
                  <span aria-hidden="true" className="admin-chart-empty-mark">
                    ↗
                  </span>
                  <strong>No paid ticket orders in the last six months</strong>
                  <p>
                    Successful paid orders for non-sample events will appear
                    here.
                  </p>
                </div>
              )}
              <p className="admin-data-note">
                Test-mode figures are simulated, not cleared funds. Net
                commission excludes paid orders with unknown Paystack fees and
                does not account for refunds.
              </p>
            </article>

            <article className="admin-panel admin-top-events-panel">
              <div className="admin-panel-heading">
                <div>
                  <p className="section-kicker">Marketplace</p>
                  <h2>Top performing events</h2>
                </div>
                <span className="admin-panel-period">All-time</span>
              </div>
              {overview.topEvents.length > 0 ? (
                <ol className="admin-top-events-list">
                  {overview.topEvents.map((event, index) => (
                    <li key={event.id}>
                      <span aria-hidden="true" className="admin-event-rank">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className="admin-top-event-copy">
                        <Link href={`/events/${encodeURIComponent(event.slug)}`}>
                          {event.title}
                        </Link>
                        <span>
                          {formatCount(event.orderCount)}{" "}
                          {event.orderCount === 1 ? "paid order" : "paid orders"}
                        </span>
                      </div>
                      <strong>{formatNaira(event.ticketValueKobo)}</strong>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="admin-top-events-empty">
                  <strong>No event sales yet</strong>
                  <p>
                    Paid orders from non-sample events will be ranked here.
                  </p>
                </div>
              )}
            </article>
          </section>

          <section
            aria-label="Moderation workspaces"
            className="admin-review-shortcuts"
          >
            <Link className="admin-review-shortcut" href="/admin/events">
              <span>
                <strong>
                  {formatCount(reviewCounts.pendingEventCount)} event
                  {reviewCounts.pendingEventCount === 1 ? "" : "s"} to review
                </strong>
                <small>Open the dedicated event review workspace</small>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link className="admin-review-shortcut" href="/admin/organizers">
              <span>
                <strong>
                  {formatCount(reviewCounts.pendingOrganizerCount)} organizer
                  {reviewCounts.pendingOrganizerCount === 1 ? "" : "s"} to verify
                </strong>
                <small>Review profiles and configure payouts</small>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
          </section>

          <section
            aria-labelledby="admin-activity-heading"
            className="admin-section"
            id="activity"
          >
            <div className="admin-section-heading">
              <div>
                <p className="section-kicker">Accountability</p>
                <h2 id="admin-activity-heading">Recent admin activity</h2>
              </div>
              <span>Latest {recentActions.length}</span>
            </div>
            {recentActions.length > 0 ? (
              <ol className="admin-audit-list">
                {recentActions.map((action) => (
                  <li key={action.id}>
                    <div>
                      <strong>{formatAction(action.action)}</strong>
                      <span title={action.targetId}>
                        {action.targetType} · ref {action.targetId.slice(0, 8)}
                      </span>
                      {action.note && <p>{action.note}</p>}
                    </div>
                    <time dateTime={action.createdAt.toISOString()}>
                      {formatDateTime(action.createdAt)}
                    </time>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyQueue message="Admin decisions will appear here." />
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

function DashboardStat({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  tone: "teal" | "gold" | "navy" | "green";
}) {
  return (
    <article className={`admin-kpi-card admin-kpi-${tone}`}>
      <div className="admin-kpi-heading">
        <span>{label}</span>
        <span aria-hidden="true" className="admin-kpi-indicator" />
      </div>
      <strong>{value}</strong>
      <p>{detail}</p>
    </article>
  );
}

function MonthlySalesChart({
  monthlySales,
}: {
  monthlySales: Awaited<
    ReturnType<typeof getAdminDashboardOverview>
  >["monthlySales"];
}) {
  const maxValue = Math.max(
    ...monthlySales.map((month) => month.ticketValueKobo),
  );

  return (
    <div
      aria-label="Monthly paid ticket value for the last six months"
      className="admin-sales-chart"
      role="img"
    >
      {monthlySales.map((month) => {
        const height =
          maxValue > 0 ? (month.ticketValueKobo / maxValue) * 100 : 0;

        return (
          <div
            className="admin-chart-month"
            key={month.month}
            title={`${month.label}: ${formatNaira(month.ticketValueKobo)} · ${formatCount(month.orderCount)} paid ${month.orderCount === 1 ? "order" : "orders"}`}
          >
            <span className="admin-chart-value">
              {month.ticketValueKobo > 0
                ? formatCompactNaira(month.ticketValueKobo)
                : ""}
            </span>
            <span className="admin-chart-bar-track">
              <span
                className="admin-chart-bar"
                style={{ height: `${height}%` }}
              />
            </span>
            <span className="admin-chart-label">{month.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function EmptyQueue({ message }: { message: string }) {
  return <div className="admin-empty-state">{message}</div>;
}

function formatCount(value: number) {
  return value.toLocaleString("en-NG");
}

function formatNaira(valueKobo: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(valueKobo / 100);
}

function formatCompactNaira(valueKobo: number) {
  return `₦${new Intl.NumberFormat("en-NG", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(valueKobo / 100)}`;
}

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(value);
}

function formatAction(value: string) {
  return value
    .replaceAll(".", " ")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
