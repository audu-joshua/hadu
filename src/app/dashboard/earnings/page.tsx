import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import styles from "./earnings.module.css";
import { DashboardHeader } from "@/features/dashboard/components/dashboard-header";
import { DashboardNavigation } from "@/features/dashboard/components/dashboard-navigation";
import { buildDashboardNotifications } from "@/features/dashboard/dashboard-notifications";
import { getCurrentUser, isPlatformAdmin } from "@/server/auth/authorization";
import { getOrganizerDashboardData } from "@/server/events/organizer-dashboard";
import { PLATFORM_FEE_PERCENT } from "@/features/pricing/pricing-model";
import {
  getOrganizerEarnings,
  parseEarningsPeriod,
} from "@/server/events/organizer-earnings";

export const metadata: Metadata = {
  title: "Earnings",
  description: "Review ticket sales, platform fees, and estimated organizer proceeds.",
};

type EarningsPageProps = {
  searchParams: Promise<{
    eventId?: string | string[];
    period?: string | string[];
  }>;
};

export default async function EarningsPage({ searchParams }: EarningsPageProps) {
  await connection();
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/auth/sign-in");

  const requestedEventId = getQueryValue(params.eventId);
  const period = parseEarningsPeriod(getQueryValue(params.period));
  const [dashboard, platformAdmin, earnings] = await Promise.all([
    getOrganizerDashboardData(user.id),
    isPlatformAdmin(user.id),
    getOrganizerEarnings(user.id, requestedEventId, period),
  ]);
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
              <h1>Earnings</h1>
              <p>Track ticket sales and the proceeds allocated to your events.</p>
            </div>
          </header>

          <form aria-label="Filter earnings" className={styles.filters} method="get">
            <label>
              <span>Event</span>
              <span className={styles.select}>
                <select defaultValue={earnings.selectedEventId ?? ""} name="eventId">
                  <option value="">All events</option>
                  {earnings.events.map((event) => (
                    <option key={event.id} value={event.id}>{event.title}</option>
                  ))}
                </select>
                <SelectChevron />
              </span>
            </label>
            <label>
              <span>Date range</span>
              <span className={styles.select}>
                <select defaultValue={period} name="period">
                  <option value="all">All time</option>
                  <option value="30d">Last 30 days</option>
                  <option value="90d">Last 90 days</option>
                </select>
                <SelectChevron />
              </span>
            </label>
            <button className="button-secondary" type="submit">Apply filters</button>
          </form>

          <section aria-label="Earnings summary" className={styles.summary}>
            <EarningsStat
              label="Ticket sales"
              value={formatNaira(earnings.summary.salesKobo)}
              className={styles.sales}
            />
            <EarningsStat
              label="Hadu platform fee"
              value={`-${PLATFORM_FEE_PERCENT}%`}
              className={styles.feeRate}
            />
            <EarningsStat
              label="Estimated proceeds"
              value={formatNaira(earnings.summary.proceedsKobo)}
              className={styles.featured}
            />
          </section>

          <aside className={styles.payoutNote}>
            <span aria-hidden="true" className={styles.payoutIcon}>
              <svg fill="none" viewBox="0 0 24 24">
                <path d="M3 9.5h18M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" />
                <path d="M16 15h2" />
              </svg>
            </span>
            <div>
              <strong>How payouts work</strong>
              <p>
                Hadu applies a {PLATFORM_FEE_PERCENT}% platform fee to paid
                ticket sales. Paystack handles settlement to your connected
                bank account; settlement confirmations are not currently shown
                here.
              </p>
            </div>
            <Link href="/dashboard/profile#organizer-profile-section">Payout settings</Link>
          </aside>

          <section aria-labelledby="earnings-transactions-heading" className={styles.transactions}>
            <div className="dashboard-section-heading">
              <div>
                <p className="section-kicker">Payment history</p>
                <h2 id="earnings-transactions-heading">Recent transactions</h2>
              </div>
              <span>{earnings.summary.payments.toLocaleString("en-NG")} payments</span>
            </div>
            {earnings.transactions.length > 0 ? (
              <div className={styles.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Event</th>
                      <th scope="col">Reference</th>
                      <th scope="col">Ticket sales</th>
                      <th scope="col">Platform fee</th>
                      <th scope="col">Est. proceeds</th>
                    </tr>
                  </thead>
                  <tbody>
                    {earnings.transactions.map((transaction) => (
                      <tr key={transaction.id}>
                        <td>{formatEventDate(transaction.verifiedAt)}</td>
                        <td>{transaction.eventTitle}</td>
                        <td><span className={styles.reference}>{transaction.reference}</span></td>
                        <td>{formatNaira(transaction.salesKobo)}</td>
                        <td>-{PLATFORM_FEE_PERCENT}%</td>
                        <td><strong>{formatNaira(transaction.proceedsKobo)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {earnings.summary.payments > earnings.transactions.length && (
                  <p className={styles.tableNote}>
                    Showing the 50 most recent payments. Summary totals include all matching payments.
                  </p>
                )}
              </div>
            ) : (
              <div className={styles.empty}>
                <span aria-hidden="true" className="dashboard-empty-mark">$</span>
                <strong>No confirmed ticket payments in this range.</strong>
                <span>Completed ticket sales will appear here after Paystack confirms payment.</span>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

function EarningsStat({
  className,
  label,
  value,
}: {
  className?: string;
  label: string;
  value: string;
}) {
  return (
    <article className={`${styles.stat}${className ? ` ${className}` : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function formatNaira(kobo: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(kobo / 100);
}

function formatEventDate(date: Date | null) {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeZone: "Africa/Lagos",
  }).format(date);
}

function getQueryValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function SelectChevron() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none">
      <path d="m3 6 5 5 5-5" />
    </svg>
  );
}
