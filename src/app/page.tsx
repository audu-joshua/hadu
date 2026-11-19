import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import styles from "./home-page.module.css";
import { AppLoader } from "@/components/app-loader";
import { EventBrowser } from "@/features/events/components/event-browser";
import { UpcomingEventCarousel } from "@/features/events/components/upcoming-event-carousel";
import type { EventRecord } from "@/features/events/types";
import {
  getPublishedEvents,
  getRecentlyPublishedEvents,
} from "@/server/events/service";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export default function HomePage() {
  const eventsPromise = getHomeEvents();
  const discoveryEventsPromise = getHomeDiscoveryEvents();

  return (
    <>
      <SiteHeader />
      <main>
        <section
          aria-labelledby="hero-title"
          className="hero-wrap"
          id="hero-wrap"
        >
          <Suspense fallback={<HomeHero events={[]} loading />}>
            <HomeHeroContent eventsPromise={eventsPromise} />
          </Suspense>
        </section>
        <Suspense fallback={<EventsLoading />}>
          <EventDiscovery eventsPromise={discoveryEventsPromise} />
        </Suspense>
        <section className="organiser-banner" id="organisers">
          <div>
            <p>For the people who make it happen</p>
            <h2>Got something good going on?</h2>
          </div>
          <Link className="button-primary" href="/create-event">
            Create an event
          </Link>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

async function getHomeEvents(): Promise<EventRecord[]> {
  await connection();
  const { data } = await getPublishedEvents({
    page: 1,
    pageSize: 4,
  });
  return data;
}

async function getHomeDiscoveryEvents(): Promise<EventRecord[]> {
  await connection();
  return getRecentlyPublishedEvents(6);
}

async function HomeHeroContent({
  eventsPromise,
}: {
  eventsPromise: Promise<EventRecord[]>;
}) {
  const events = await eventsPromise;
  return <HomeHero events={events.slice(0, 4)} />;
}

function HomeHero({
  events,
  loading = false,
}: {
  events: EventRecord[];
  loading?: boolean;
}) {
  return (
    <div className={`hero ${styles.hero}`}>
      <div className="hero-copy">
        <p className="eyebrow">
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
            <path d="M16 8.2c0 4.1-6 9.3-6 9.3S4 12.3 4 8.2a6 6 0 1 1 12 0Z" />
            <circle cx="10" cy="8" r="2" />
          </svg>
          Your city. Your next thing.
        </p>
        <h1 id="hero-title">
          Find what&apos;s on in
          <br />
          <span className="hero-yola">Yola.</span>
        </h1>
        <p className="hero-description hero-description-desktop">
          Live music, nightlife, workshops and community days. Pick an event,
          grab your ticket, show up.
        </p>
        <p className="hero-description hero-description-mobile">
          Pick an event, grab your ticket, show up.
        </p>
        <div className="hero-actions">
          <Link className="hero-primary-action" href="/events">
            Explore events
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
              <path d="M3.5 10h13m-6-6 6 6-6 6" />
            </svg>
          </Link>
          <Link className="hero-host-action" href="/create-event">
            Host an event
          </Link>
        </div>
        <p className="hero-benefits">
          Guest checkout <span aria-hidden="true">·</span> Ticket on your phone
          <span aria-hidden="true">·</span> Free to list your event
        </p>
      </div>
      <div className="hero-art">
        <UpcomingEventCarousel events={events} loading={loading} />
      </div>
    </div>
  );
}

async function EventDiscovery({
  eventsPromise,
}: {
  eventsPromise: Promise<EventRecord[]>;
}) {
  const events = await eventsPromise;
  return (
    <>
      <EventBrowser events={events} homePreview />
      <section aria-labelledby="how-hadu-works" className="home-how-section">
        <div className="home-how-intro">
          <p className="section-kicker">Good plans, made simple</p>
          <h2 id="how-hadu-works">A better way to show up.</h2>
          <p>
            Find something happening nearby, make a plan, and get through the
            door without the fuss.
          </p>
        </div>
        <div className="home-how-cards">
          <article>
            <span aria-hidden="true">01</span>
            <h3>Find your next thing</h3>
            <p>Explore local events by date, category, or the places you love.</p>
          </article>
          <article>
            <span aria-hidden="true">02</span>
            <h3>Get your ticket</h3>
            <p>See the event details up front and check out as a guest.</p>
          </article>
          <article>
            <span aria-hidden="true">03</span>
            <h3>Meet us there</h3>
            <p>Keep your ticket handy and enjoy the moment when you arrive.</p>
          </article>
        </div>
      </section>
      <section className="home-local-note">
        <div>
          <p className="section-kicker">Rooted here, ready to grow</p>
          <h2>Made for Yola. Open to everywhere.</h2>
        </div>
        <p>
          Hadu brings the people, places, and plans that make our community
          feel like home into one place.
        </p>
      </section>
    </>
  );
}

function EventsLoading() {
  return (
    <section className="discovery" id="events" aria-busy="true">
      <p className="section-kicker">The good stuff, close by</p>
      <AppLoader
        className="app-loader--section"
        label="Finding events"
        size="small"
      />
    </section>
  );
}
