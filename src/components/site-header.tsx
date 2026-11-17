"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthNavigation } from "@/features/auth/components/auth-navigation";
import { PricingMenuItem } from "@/features/pricing/components/pricing-menu-item";

export function SiteHeader() {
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
          <Link className="nav-link" href="/events">
            Explore
          </Link>
          <PricingMenuItem className="nav-link">Pricing</PricingMenuItem>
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
              For organisers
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
          <div className="mobile-menu-footer" aria-hidden="true">
            <Image
              src="/hadu-brand-assets (1)/1-wordmark/hadu-wordmark-color-light.svg"
              alt=""
              width={3026}
              height={1416}
            />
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
          className="header-cta header-cta-desktop"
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
