"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AuthNavigation } from "@/features/auth/components/auth-navigation";
import { PricingMenuItem } from "@/features/pricing/components/pricing-menu-item";
import { HaduWordmark } from "./hadu-wordmark";

export function SiteHeader() {
  const pathname = usePathname();
  const [compact, setCompact] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [organizerMenuOpen, setOrganizerMenuOpen] = useState(false);

  useEffect(() => {
    const heroSelector =
      ".hero-wrap, .pricing-hero, .events-featured, .event-detail-hero";
    const mediaQuery = window.matchMedia("(min-width: 721px)");
    let observer: IntersectionObserver | undefined;
    let heroElement: HTMLElement | null = null;

    function observeHero() {
      const nextHero = document.querySelector<HTMLElement>(heroSelector);
      if (!mediaQuery.matches || !nextHero) {
        observer?.disconnect();
        observer = undefined;
        heroElement = nextHero;
        setCompact(false);
        return;
      }
      if (nextHero === heroElement && observer) {
        return;
      }
      observer?.disconnect();
      heroElement = nextHero;
      observer = new IntersectionObserver(
        ([entry]) => {
          setCompact(
            !entry.isIntersecting && entry.boundingClientRect.bottom < 0,
          );
        },
        { threshold: 0 },
      );
      observer.observe(heroElement);
    }

    const mutations = new MutationObserver(observeHero);
    mutations.observe(document.body, { childList: true, subtree: true });
    observeHero();
    mediaQuery.addEventListener("change", observeHero);
    return () => {
      observer?.disconnect();
      mutations.disconnect();
      mediaQuery.removeEventListener("change", observeHero);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  return (
    <div className={`site-header-anchor${compact ? " is-compact" : ""}`}>
      <header className={`site-header${compact ? " is-compact" : ""}`}>
        <nav
          className={`header-links${menuOpen ? " is-open" : ""}`}
          id="main-navigation"
          aria-label="Main navigation"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setMenuOpen(false);
              setOrganizerMenuOpen(false);
              document.querySelector<HTMLButtonElement>(".menu-toggle")?.focus();
            }
          }}
          onClick={(event) => {
            if (
              event.target instanceof Element &&
              event.target.closest("a")
            ) {
              setMenuOpen(false);
              setOrganizerMenuOpen(false);
            }
          }}
        >
          <div className="mobile-menu-intro">
            <span>YOLA, ADAMAWA</span>
            <h2>Make room for good plans.</h2>
            <p>Discover local events and the people bringing the city together.</p>
          </div>
          <Link
            aria-current={pathname === "/" ? "page" : undefined}
            className={`nav-link mobile-nav-home${pathname === "/" ? " is-current" : ""}`}
            href="/"
          >
            <MobileNavIcon name="home" />
            <span>Home</span>
          </Link>
          <Link
            aria-current={pathname.startsWith("/events") ? "page" : undefined}
            className={`nav-link${pathname.startsWith("/events") ? " is-current" : ""}`}
            href="/events"
          >
            <MobileNavIcon name="explore" />
            <span className="desktop-nav-label">Explore</span>
            <span className="mobile-nav-label">Explore events</span>
          </Link>
          <div
            className="organizer-menu"
            onBlur={(event) => {
              if (
                (!(event.relatedTarget instanceof Node) ||
                  !event.currentTarget.contains(event.relatedTarget)) &&
                !event.currentTarget.matches(":hover")
              ) {
                setOrganizerMenuOpen(false);
              }
            }}
            onFocusCapture={() => {
              if (window.matchMedia("(min-width: 761px)").matches) {
                setOrganizerMenuOpen(true);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setOrganizerMenuOpen(false);
                event.currentTarget.querySelector("button")?.focus();
                event.stopPropagation();
              }
            }}
            onPointerEnter={(event) => {
              if (
                event.pointerType === "mouse" &&
                window.matchMedia("(min-width: 761px)").matches
              ) {
                setOrganizerMenuOpen(true);
              }
            }}
            onPointerLeave={(event) => {
              const keyboardFocused =
                document.activeElement instanceof HTMLElement &&
                document.activeElement.matches(":focus-visible");
              if (
                event.pointerType === "mouse" &&
                !keyboardFocused
              ) {
                setOrganizerMenuOpen(false);
              }
            }}
          >
            <button
              className="nav-link organizer-menu-trigger"
              type="button"
              aria-expanded={organizerMenuOpen}
              aria-controls="organizer-submenu"
              onClick={() => {
                if (!window.matchMedia("(min-width: 761px)").matches) {
                  setOrganizerMenuOpen((open) => !open);
                }
              }}
            >
              <MobileNavIcon name="organise" />
              <span>For organisers</span>
              <svg
                className="organizer-chevron"
                aria-hidden="true"
                viewBox="0 0 12 8"
                fill="none"
              >
                <path d="m1 1.5 5 5 5-5" />
              </svg>
            </button>
            <div
              className={`organizer-submenu${organizerMenuOpen ? " is-open" : ""}`}
              id="organizer-submenu"
              aria-hidden={!organizerMenuOpen}
            >
              <AuthNavigation />
              <Link
                className="header-cta organizer-create-link"
                href="/create-event"
              >
                Create event
                <span className="header-cta-icon" aria-hidden="true">
                  <svg viewBox="0 0 16 16" fill="none">
                    <path d="M3 8h10M8 3l5 5-5 5" />
                  </svg>
                </span>
              </Link>
            </div>
          </div>
          <PricingMenuItem className="nav-link pricing-menu-link">
            <MobileNavIcon name="pricing" />
            <span>Pricing</span>
          </PricingMenuItem>
          <a className="nav-link mobile-support-link" href="mailto:hello@hadu.com.ng">
            <MobileNavIcon name="support" />
            <span>Help &amp; Support</span>
          </a>
          <div className="mobile-menu-footer">
            <Link className="mobile-menu-cta" href="/create-event">
              <span className="mobile-menu-cta-icon" aria-hidden="true">
                <MobileNavIcon name="organise" />
              </span>
              <span className="mobile-menu-cta-copy">
                <strong>Host an event on Hadu</strong>
                <span>Create, manage and sell tickets with ease.</span>
              </span>
              <span className="mobile-menu-cta-button">
                Get started
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                  <path d="M4 10h12m-6-6 6 6-6 6" />
                </svg>
              </span>
            </Link>
            <span aria-hidden="true" className="mobile-menu-watermark">
              <HaduWordmark />
            </span>
          </div>
        </nav>

        <Link
          className={`brand${compact ? " brand-compact" : ""}`}
          href="/"
          aria-label="hadu home"
          onClick={() => setMenuOpen(false)}
        >
          {compact ? (
            <Image
              className="brand-initial-image"
              src="/hadu-brand-assets (1)/3-symbol/hadu-initial-on-white.png"
              alt=""
              width={1024}
              height={1024}
            />
          ) : (
            <Image
              className="brand-wordmark-image"
              src="/hadu-brand-assets (1)/1-wordmark/hadu-wordmark-color-light.svg"
              alt=""
              width={3026}
              height={1416}
            />
          )}
        </Link>

        <Link
          className={`header-cta header-cta-desktop${menuOpen ? " is-menu-open" : ""}`}
          href="/events"
          onClick={() => setMenuOpen(false)}
        >
          Find an event
          <span className="header-cta-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" fill="none">
              <path d="M3 8h10M8 3l5 5-5 5" />
            </svg>
          </span>
        </Link>

        <button
          className={`menu-toggle${menuOpen ? " is-open" : ""}`}
          type="button"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          aria-controls="main-navigation"
          onClick={() => {
            setMenuOpen((open) => !open);
            setOrganizerMenuOpen(false);
          }}
        >
          <span />
          <span />
          <span />
        </button>
      </header>
    </div>
  );
}

function MobileNavIcon({
  name,
}: {
  name: "home" | "explore" | "organise" | "pricing" | "support";
}) {
  switch (name) {
    case "home":
      return (
        <svg aria-hidden="true" className="mobile-nav-icon" viewBox="0 0 24 24" fill="none">
          <path d="m3.5 10 8.5-7 8.5 7v10.5h-6v-7h-5v7h-6V10Z" />
        </svg>
      );
    case "explore":
      return (
        <svg aria-hidden="true" className="mobile-nav-icon" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" />
          <path d="m15.8 8.2-2.5 5.1-5.1 2.5 2.5-5.1 5.1-2.5Z" />
        </svg>
      );
    case "organise":
      return (
        <svg aria-hidden="true" className="mobile-nav-icon" viewBox="0 0 24 24" fill="none">
          <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
          <path d="M8 3v4M16 3v4M4 10h16" />
        </svg>
      );
    case "pricing":
      return (
        <svg aria-hidden="true" className="mobile-nav-icon" viewBox="0 0 24 24" fill="none">
          <path d="M3.5 11V4h7l10 10-6.5 6.5-10-10Z" />
          <circle cx="8" cy="8" r="1" />
        </svg>
      );
    case "support":
      return (
        <svg aria-hidden="true" className="mobile-nav-icon" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.7 9a2.4 2.4 0 1 1 4.1 1.7c-1.1 1.1-1.8 1.4-1.8 3" />
          <path d="M12 17.5h.01" />
        </svg>
      );
  }
}
