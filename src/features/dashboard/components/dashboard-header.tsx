"use client";

import Link from "next/link";

export type DashboardNotification = {
  id: string;
  title: string;
  detail: string | null;
  href: string;
  date: string | null;
};

export function DashboardHeader({
  notifications,
  platformAdmin,
}: {
  notifications: DashboardNotification[];
  platformAdmin: boolean;
}) {
  return (
    <header className="dashboard-header-bar">
      <div className="dashboard-header-title">
        <span>Organizer workspace</span>
        <strong>Dashboard</strong>
      </div>
      <div className="dashboard-header-actions">
        <Link className="dashboard-header-site-link" href="/">
          View public site
        </Link>
        {platformAdmin && (
          <Link className="dashboard-header-site-link" href="/admin">
            Admin dashboard
          </Link>
        )}
        <Link className="button-primary" href="/create-event">
          Create an event
        </Link>
        <details className="dashboard-header-notifications" id="notifications">
          <summary
            aria-label={
              notifications.length
                ? `Notifications, ${notifications.length} updates`
                : "Notifications"
            }
            title="Notifications"
          >
            <NotificationIcon />
            {notifications.length > 0 && (
              <span className="dashboard-header-notification-count">
                {notifications.length > 99 ? "99+" : notifications.length}
              </span>
            )}
          </summary>
          <div className="dashboard-notification-popover">
            <div className="dashboard-notification-popover-heading">
              <strong>Notifications</strong>
              {notifications.length > 0 && (
                <span>{notifications.length} updates</span>
              )}
            </div>
            {notifications.length > 0 ? (
              <div className="dashboard-notification-list">
                {notifications.map((notification) => (
                  <article
                    className="dashboard-notification"
                    key={notification.id}
                  >
                    <span
                      aria-hidden="true"
                      className="dashboard-notification-mark"
                    >
                      !
                    </span>
                    <div>
                      <strong>{notification.title}</strong>
                      {notification.detail && <p>{notification.detail}</p>}
                      {notification.date && (
                        <time dateTime={notification.date}>
                          Updated{" "}
                          {new Intl.DateTimeFormat("en-NG", {
                            dateStyle: "medium",
                            timeZone: "Africa/Lagos",
                          }).format(new Date(notification.date))}
                        </time>
                      )}
                    </div>
                    <Link href={notification.href}>View</Link>
                  </article>
                ))}
              </div>
            ) : (
              <p className="dashboard-notifications-empty">
                No new notifications. Event and profile updates will appear
                here.
              </p>
            )}
          </div>
        </details>
      </div>
    </header>
  );
}

function NotificationIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M15.5 7.7a5.5 5.5 0 0 0-11 0c0 6.3-2 6.3-2 7.4h15c0-1.1-2-1.1-2-7.4ZM8 17.2h4" />
    </svg>
  );
}
