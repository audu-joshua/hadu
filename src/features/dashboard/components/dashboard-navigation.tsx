"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { PricingMenuItem } from "@/features/pricing/components/pricing-menu-item";
import styles from "./dashboard-navigation.module.css";

export function DashboardNavigation({
  platformAdmin,
  userName,
}: {
  platformAdmin: boolean;
  userName: string;
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!isMenuOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    }
    function closeOnDesktop() {
      if (window.matchMedia("(min-width: 761px)").matches) {
        setIsMenuOpen(false);
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", closeOnDesktop);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", closeOnDesktop);
    };
  }, [isMenuOpen]);

  return (
    <aside
      className={`dashboard-sidebar ${styles.sidebar}${isMenuOpen ? " is-mobile-menu-open" : ""}`}
    >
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
        <button
          aria-controls="dashboard-sidebar-drawer"
          aria-expanded={isMenuOpen}
          aria-label={
            isMenuOpen ? "Close workspace menu" : "Open workspace menu"
          }
          className="dashboard-mobile-menu-toggle"
          onClick={() => setIsMenuOpen((open) => !open)}
          type="button"
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      {isMenuOpen && (
        <button
          aria-label="Close workspace menu"
          className="dashboard-sidebar-backdrop"
          onClick={() => setIsMenuOpen(false)}
          type="button"
        />
      )}

      <div className="dashboard-sidebar-drawer" id="dashboard-sidebar-drawer">
        <div className="dashboard-sidebar-drawer-top">
          <strong>Workspace menu</strong>
          <button
            aria-label="Close workspace menu"
            className="dashboard-mobile-menu-close"
            onClick={() => setIsMenuOpen(false)}
            type="button"
          >
            <span />
            <span />
          </button>
        </div>
        <div className={`dashboard-sidebar-account ${styles.account}`}>
          <Link
            aria-current={pathname.startsWith("/dashboard/profile") ? "page" : undefined}
            aria-label={`Open profile and payout settings for ${userName}`}
            className={`dashboard-account-avatar ${styles.avatarLink}`}
            href="/dashboard/profile"
            title="Open profile and payout settings"
          >
            {userName.slice(0, 1).toUpperCase()}
          </Link>
          <span className="dashboard-account-name">{userName}</span>
          <SignOutButton />
        </div>

        <nav
          aria-label="Organizer workspace"
          className="dashboard-nav"
          onClick={() => setIsMenuOpen(false)}
        >
          <p className="dashboard-nav-heading">Workspace</p>
          <Link
            aria-current={pathname === "/dashboard" ? "page" : undefined}
            className={`dashboard-nav-item${pathname === "/dashboard" ? " is-active" : ""}`}
            href="/dashboard"
          >
            <DashboardIcon />
            <span>Dashboard</span>
          </Link>
          <Link className="dashboard-nav-item" href="/dashboard#events">
            <EventsIcon />
            <span>Events</span>
          </Link>
          <Link
            aria-current={
              pathname.startsWith("/dashboard/tickets") ? "page" : undefined
            }
            className={`dashboard-nav-item${pathname.startsWith("/dashboard/tickets") ? " is-active" : ""}`}
            href="/dashboard/tickets"
          >
            <TicketIcon />
            <span>Tickets</span>
          </Link>

          <p className="dashboard-nav-heading dashboard-nav-heading-spaced">
            Management
          </p>
          <Link
            aria-current={pathname.startsWith("/dashboard/team") ? "page" : undefined}
            className={`dashboard-nav-item${pathname.startsWith("/dashboard/team") ? " is-active" : ""}`}
            href="/dashboard/team"
          >
            <TeamIcon />
            <span>Team</span>
          </Link>
          <Link
            aria-current={pathname.startsWith("/dashboard/delegated") ? "page" : undefined}
            className={`dashboard-nav-item${pathname.startsWith("/dashboard/delegated") ? " is-active" : ""}`}
            href="/dashboard/delegated"
          >
            <TeamIcon />
            <span>Delegated access</span>
          </Link>
          <Link
            aria-current={pathname.startsWith("/dashboard/earnings") ? "page" : undefined}
            className={`dashboard-nav-item${pathname.startsWith("/dashboard/earnings") ? " is-active" : ""}`}
            href="/dashboard/earnings"
          >
            <EarningsIcon />
            <span>Earnings</span>
          </Link>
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
          <Link
            aria-current={pathname.startsWith("/dashboard/profile") ? "page" : undefined}
            className={`dashboard-nav-item${pathname.startsWith("/dashboard/profile") ? " is-active" : ""}`}
            href="/dashboard/profile"
          >
            <ProfileIcon />
            <span>Profile & payouts</span>
          </Link>
          <Link className="dashboard-nav-item" href="/">
            <PublicSiteIcon />
            <span>View public site</span>
          </Link>
          {platformAdmin && (
            <Link className="dashboard-nav-item" href="/admin">
              <AdminIcon />
              <span>Admin dashboard</span>
            </Link>
          )}
          <PricingMenuItem className="dashboard-nav-item dashboard-nav-button">
            <PricingIcon />
            <span>Pricing</span>
          </PricingMenuItem>
        </nav>
      </div>
    </aside>
  );
}

function PublicSiteIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="10" r="7" />
      <path d="M3 10h14M10 3a11 11 0 0 1 0 14M10 3a11 11 0 0 0 0 14" />
    </svg>
  );
}

function ProfileIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="6.5" r="3" />
      <path d="M4 17v-1a6 6 0 0 1 12 0v1H4Z" />
    </svg>
  );
}

function AdminIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M3 16.5h14M5 13V9M10 13V5M15 13V7" />
      <path d="M4 5.5h3M8.5 2.5h3M13 4h3" />
    </svg>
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
