import Link from "next/link";
import { HaduWordmark } from "@/components/hadu-wordmark";
import { SignOutButton } from "@/features/auth/components/sign-out-button";

type AdminNavigationProps = {
  userName: string;
  email: string;
  pendingEventCount: number;
  pendingOrganizerCount: number;
  activeItem: "overview" | "events" | "manage-events" | "organizers";
};

export function AdminNavigation({
  userName,
  email,
  pendingEventCount,
  pendingOrganizerCount,
  activeItem,
}: AdminNavigationProps) {
  return (
    <aside className="admin-sidebar">
      <Link aria-label="hadu. platform admin overview" className="admin-brand" href="/admin">
        <HaduWordmark />
        <span>ADMIN</span>
      </Link>

      <div className="admin-sidebar-account">
        <span aria-hidden="true" className="admin-account-avatar">
          {userName.slice(0, 1).toUpperCase()}
        </span>
        <span className="admin-account-copy">
          <strong>{userName}</strong>
          <small>{email}</small>
        </span>
        <SignOutButton />
      </div>

      <nav aria-label="Platform administration" className="admin-nav">
        <p className="admin-nav-heading">Workspace</p>
        <Link
          aria-current={activeItem === "overview" ? "page" : undefined}
          className={`admin-nav-item${activeItem === "overview" ? " is-active" : ""}`}
          href="/admin"
        >
          <OverviewIcon />
          <span>Overview</span>
        </Link>
        <Link
          aria-current={activeItem === "events" ? "page" : undefined}
          className={`admin-nav-item${activeItem === "events" ? " is-active" : ""}`}
          href="/admin/events"
        >
          <EventsIcon />
          <span>Event reviews</span>
          {pendingEventCount > 0 && (
            <small className="admin-nav-count">{pendingEventCount}</small>
          )}
        </Link>
        <Link
          aria-current={activeItem === "manage-events" ? "page" : undefined}
          className={`admin-nav-item${activeItem === "manage-events" ? " is-active" : ""}`}
          href="/admin/manage-events"
        >
          <EventsIcon />
          <span>Manage events</span>
        </Link>
        <Link
          aria-current={activeItem === "organizers" ? "page" : undefined}
          className={`admin-nav-item${activeItem === "organizers" ? " is-active" : ""}`}
          href="/admin/organizers"
        >
          <OrganizersIcon />
          <span>Organizer verification</span>
          {pendingOrganizerCount > 0 && (
            <small className="admin-nav-count">{pendingOrganizerCount}</small>
          )}
        </Link>
        <Link className="admin-nav-item" href="/admin#activity">
          <ActivityIcon />
          <span>Admin activity</span>
        </Link>
      </nav>

      <div className="admin-sidebar-bottom">
        <Link href="/dashboard">Organizer dashboard</Link>
        <Link href="/">View public site</Link>
      </div>
    </aside>
  );
}

function OverviewIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <rect height="5" rx="1" width="5" x="3" y="3" />
      <rect height="5" rx="1" width="5" x="12" y="3" />
      <rect height="5" rx="1" width="5" x="3" y="12" />
      <rect height="5" rx="1" width="5" x="12" y="12" />
    </svg>
  );
}

function EventsIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <rect height="13" rx="2" width="14" x="3" y="4" />
      <path d="M6.5 2.5v3M13.5 2.5v3M3 8h14" />
    </svg>
  );
}

function OrganizersIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <circle cx="7" cy="7" r="3" />
      <path d="M2.5 16v-1a4.5 4.5 0 0 1 9 0v1M13 4.5a3 3 0 0 1 0 5.7M14 12a4 4 0 0 1 3.5 4" />
    </svg>
  );
}

function ActivityIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <path d="M3 10h3l2-5 4 10 2-5h3" />
    </svg>
  );
}
