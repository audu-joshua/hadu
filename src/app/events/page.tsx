import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { AppLoader } from "@/components/app-loader";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { EventBrowser } from "@/features/events/components/event-browser";
import { UpcomingEventCarousel } from "@/features/events/components/upcoming-event-carousel";
import styles from "./events-page.module.css";
import {
  getPublishedEvents,
  getRecentlyPublishedEvents,
} from "@/server/events/service";

export const metadata: Metadata = {
  title: "Explore events in Yola",
  description:
    "Browse upcoming events in Yola, Adamawa. Find a plan, explore ticket options, and share it with friends.",
};

export default function EventsPage() {
  return (
    <>
      <SiteHeader />
      <Suspense fallback={<EventsPageLoading />}>
        <EventsPageContent />
      </Suspense>
      <SiteFooter />
    </>
  );
}

async function EventsPageContent() {
  await connection();
  const [result, featuredEvents] = await Promise.all([
    getPublishedEvents({ page: 1, pageSize: 50 }),
    getRecentlyPublishedEvents(3),
  ]);

  return (
    <main className={`events-page ${styles.page}`}>
      <section
        aria-labelledby="events-page-title"
        className="events-featured"
      >
        <div className="events-featured-heading">
          <div>
            <p className="section-kicker">The next good plan starts here</p>
            <h1 id="events-page-title">
              Yola, <span>what’s on?</span>
            </h1>
          </div>
          <Link className="events-featured-link" href="/events#events">
            Explore every event
            <span aria-hidden="true">↓</span>
          </Link>
        </div>
        <div className="events-featured-showcase">
          <div className="events-featured-label">
            <span>RECENTLY PUBLISHED IN YOLA</span>
            <span>01 — {String(featuredEvents.length).padStart(2, "0")}</span>
          </div>
          <UpcomingEventCarousel
            events={featuredEvents}
            variant="featured"
          />
        </div>
      </section>
      <EventBrowser
        allEventsMode
        events={result.data}
        initialPagination={result.pagination}
      />
    </main>
  );
}

function EventsPageLoading() {
  return (
    <main className="page-loading-main">
      <AppLoader
        className="app-loader--section"
        label="Finding events"
        size="small"
      />
    </main>
  );
}
