"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthNavigation } from "@/features/auth/components/auth-navigation";
import { HaduWordmark } from "./hadu-wordmark";

export function SiteHeader() {
  const [compact, setCompact] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [organizerMenuOpen, setOrganizerMenuOpen] = useState(false);

  useEffect(() => {
    const hero = document.querySelector(".hero-wrap");
    if (!(hero instanceof HTMLElement)) {
      return;
    }
    const heroElement = hero;

    const mediaQuery = window.matchMedia("(min-width: 721px)");
    let observer: IntersectionObserver | undefined;

    function updateCompactNavigation() {
      observer?.disconnect();
      observer = undefined;

      if (!mediaQuery.matches) {
        setCompact(false);
        return;
      }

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

    updateCompactNavigation();
    mediaQuery.addEventListener("change", updateCompactNavigation);
    return () => {
      observer?.disconnect();
      mediaQuery.removeEventListener("change", updateCompactNavigation);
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
          <Link className="nav-link" href="/#events">
            Explore
          </Link>
          <div
            className="organizer-menu"
            onMouseEnter={() => setOrganizerMenuOpen(true)}
            onMouseLeave={() => setOrganizerMenuOpen(false)}
            onBlur={(event) => {
              if (
                !(event.relatedTarget instanceof Node) ||
                !event.currentTarget.contains(event.relatedTarget)
              ) {
                setOrganizerMenuOpen(false);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setOrganizerMenuOpen(false);
                event.currentTarget.querySelector("button")?.focus();
                event.stopPropagation();
              }
            }}
          >
            <button
              className="nav-link organizer-menu-trigger"
              type="button"
              aria-expanded={organizerMenuOpen}
              aria-controls="organizer-submenu"
              onClick={() => setOrganizerMenuOpen((open) => !open)}
              onFocus={() => setOrganizerMenuOpen(true)}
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
              src="/hadu-brand-assets (1)/1-wordmark/hadu-wordmark-color-light.png"
              alt=""
              width={2400}
              height={1123}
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
            <HaduWordmark />
          )}
        </Link>

        <Link className="header-cta header-cta-desktop" href="/#events">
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
            setMenuOpen((open) => {
              const nextOpen = !open;
              setOrganizerMenuOpen(nextOpen);
              return nextOpen;
            });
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
