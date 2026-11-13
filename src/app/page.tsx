import { Suspense } from "react";
import { connection } from "next/server";
import { EventBrowser } from "@/features/events/components/event-browser";
import { getPublishedEvents } from "@/server/events/service";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export default function HomePage() {
  return (
    <>
      <div className="preview-note">
        <span aria-hidden="true" />
        Preview mode — these are sample events, not live listings.
      </div>
      <SiteHeader />
      <main>
        <section className="hero-wrap" aria-labelledby="hero-title">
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
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="hero-ticket">
                <span className="ticket-sun" />
                <span className="ticket-copy">
                  <small>Yola · together</small>
                  <strong>MAKE A NIGHT OF IT</strong>
                </span>
                <span className="ticket-stub">YOUR NEXT GOOD MEMORY</span>
              </div>
              <span className="hero-spark">✳</span>
            </div>
          </div>
        </section>
        <Suspense fallback={<EventsLoading />}>
          <EventDiscovery />
        </Suspense>
        <section className="organiser-banner" id="organisers">
          <div>
            <p>For the people who make it happen</p>
            <h2>Got something good going on?</h2>
          </div>
          <span className="button-primary" aria-disabled="true">
            Organiser tools are coming soon
          </span>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

async function EventDiscovery() {
  await connection();
  const { data: events } = await getPublishedEvents({
    page: 1,
    pageSize: 100,
  });

  return (
    <EventBrowser events={events} />
  );
}

function EventsLoading() {
  return (
    <section className="discovery" id="events" aria-busy="true">
      <p className="section-kicker">The good stuff, close by</p>
      <h2>Finding events…</h2>
    </section>
  );
}
