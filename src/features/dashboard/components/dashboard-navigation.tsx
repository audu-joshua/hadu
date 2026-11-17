"use client";

import Image from "next/image";
import Link from "next/link";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { PricingMenuItem } from "@/features/pricing/components/pricing-menu-item";

export function DashboardNavigation({
  userName,
}: {
  userName: string;
}) {
  return (
    <aside className="dashboard-sidebar">
      <div className="dashboard-sidebar-top">
        <Link
          aria-label="hadu. organizer dashboard"
          className="dashboard-brand"
          href="/dashboard"
        >
          <Image
            alt=""
            className="dashboard-brand-image"
            height={1416}
            src="/hadu-brand-assets (1)/1-wordmark/hadu-wordmark-color-light.svg"
            width={3026}
          />
        </Link>
        <div className="dashboard-sidebar-account">
          <span className="dashboard-account-avatar" aria-hidden="true">
            {userName.slice(0, 1).toUpperCase()}
          </span>
          <span className="dashboard-account-name">{userName}</span>
          <SignOutButton />
        </div>
      </div>

      <nav aria-label="Organizer workspace" className="dashboard-nav">
        <p className="dashboard-nav-heading">Workspace</p>
        <Link
          aria-current="page"
          className="dashboard-nav-item is-active"
          href="/dashboard"
        >
          <DashboardIcon />
          <span>Dashboard</span>
        </Link>
        <a className="dashboard-nav-item" href="#events">
          <EventsIcon />
          <span>Events</span>
        </a>
        <a className="dashboard-nav-item" href="#notifications">
          <NotificationIcon />
          <span>Notifications</span>
        </a>
        <span
          aria-disabled="true"
          className="dashboard-nav-item is-unavailable"
          title="Ticket management is coming soon"
        >
          <TicketIcon />
          <span>Tickets</span>
          <small>Coming soon</small>
        </span>

        <p className="dashboard-nav-heading dashboard-nav-heading-spaced">
          Management
        </p>
        <span
          aria-disabled="true"
          className="dashboard-nav-item is-unavailable"
          title="Team management is coming soon"
        >
          <TeamIcon />
          <span>Team</span>
          <small>Coming soon</small>
        </span>
        <span
          aria-disabled="true"
          className="dashboard-nav-item is-unavailable"
          title="Earnings are coming soon"
        >
          <EarningsIcon />
          <span>Earnings</span>
          <small>Coming soon</small>
        </span>
        <span
          aria-disabled="true"
          className="dashboard-nav-item is-unavailable"
          title="Reports are coming soon"
        >
          <ReportsIcon />
          <span>Reports</span>
          <small>Coming soon</small>
        </span>

        <p className="dashboard-nav-heading dashboard-nav-heading-spaced">
          Account
        </p>
        <PricingMenuItem className="dashboard-nav-item dashboard-nav-button">
          <PricingIcon />
          <span>Pricing</span>
        </PricingMenuItem>
      </nav>

    </aside>
  );
}

function DashboardIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <rect x="3" y="3" width="5" height="5" rx="1" />
      <rect x="12" y="3" width="5" height="5" rx="1" />
      <rect x="3" y="12" width="5" height="5" rx="1" />
      <rect x="12" y="12" width="5" height="5" rx="1" />
    </svg>
  );
}

function EventsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <rect x="3" y="4" width="14" height="13" rx="2" />
      <path d="M6.5 2.5v3M13.5 2.5v3M3 8h14" />
    </svg>
  );
}

function TicketIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M3 6a2 2 0 0 0 0 4 2 2 0 0 0 0 4h14v-4a2 2 0 0 1 0-4V4H3v2Z" />
      <path d="M8 6.5v1M8 10v1M8 13.5v.1" />
    </svg>
  );
}

function TeamIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <circle cx="7" cy="7" r="3" />
      <path d="M2.5 16v-1a4.5 4.5 0 0 1 9 0v1M13 4.5a3 3 0 0 1 0 5.7M14 12a4 4 0 0 1 3.5 4" />
    </svg>
  );
}

function EarningsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M3 16.5h14M5 13V9M10 13V5M15 13V7" />
    </svg>
  );
}

function ReportsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M5 2.5h7l4 4V17H5z" />
      <path d="M12 2.5V7h4M8 10h5M8 13h5" />
    </svg>
  );
}

function PricingIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="10" r="7" />
      <path d="M12.5 7.5c-.4-.7-1.2-1-2.2-1-1.2 0-2 .6-2 1.5 0 2.3 4.4 1 4.4 3.4 0 1-.9 1.8-2.3 1.8-1 0-1.9-.4-2.4-1.2M10.1 5v10" />
    </svg>
  );
}

function NotificationIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M15.5 7.7a5.5 5.5 0 0 0-11 0c0 6.3-2 6.3-2 7.4h15c0-1.1-2-1.1-2-7.4ZM8 17.2h4" />
    </svg>
  );
}
