import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { AppLoader } from "@/components/app-loader";
import { EventBrowser } from "@/features/events/components/event-browser";
import { UpcomingEventCarousel } from "@/features/events/components/upcoming-event-carousel";
import type { EventRecord } from "@/features/events/types";
import { getPublishedEvents } from "@/server/events/service";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export default function HomePage() {
  const eventsPromise = getHomeEvents();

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
          <EventDiscovery eventsPromise={eventsPromise} />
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
    pageSize: 100,
  });
  return data;
}

async function HomeHeroContent({
  eventsPromise,
}: {
  eventsPromise: Promise<EventRecord[]>;
}) {
  const events = await eventsPromise;
  return <HomeHero events={events.slice(0, 5)} />;
}

function HomeHero({
  events,
  loading = false,
}: {
  events: EventRecord[];
  loading?: boolean;
}) {
  return (
    <div className="hero">
      <div className="hero-copy">
        <p className="eyebrow">Good things happen in Yola</p>
        <h1 id="hero-title">
          Your city.
          <br />
          Your <span>next thing.</span>
        </h1>
        <p className="hero-description">
          From live music to little local gems, find the moments worth
          getting out for.
        </p>
        <div className="hero-actions">
          <Link className="button-primary" href="/events">
            Explore events
          </Link>
          <Link className="hero-secondary-action" href="/create-event">
            I’m hosting an event
          </Link>
        </div>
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
      <EventBrowser events={events.slice(0, 6)} showAllEventsLink />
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
