import { loadEnvConfig } from "@next/env";
import { parseEnv } from "@neon/env";
import neonConfig from "../neon";
import { createDemoEvents } from "../src/server/events/demo-events";
import { createDb } from "../src/server/db/client";
import { events, organizers, ticketTypes } from "../src/server/db/schema";

loadEnvConfig(process.cwd(), true);

async function seedDevDatabase() {
  const branch = process.env.NEON_BRANCH;
  if (!branch || !["dev", "auth-dev"].includes(branch)) {
    throw new Error(
      "Seeding is restricted to the Neon dev/auth-dev branches.",
    );
  }

  const { postgres } = parseEnv(neonConfig, ["DATABASE_URL"]);
  const database = createDb(postgres.databaseUrl);
  const demoEvents = createDemoEvents();

  for (const event of demoEvents) {
    const organizerSlug = `${event.slug}-organizer`;
    const [organizer] = await database
      .insert(organizers)
      .values({
        slug: organizerSlug,
        displayName: event.organizerName,
        status: "verified",
        isDemo: true,
      })
      .onConflictDoUpdate({
        target: organizers.slug,
        set: {
          displayName: event.organizerName,
          status: "verified",
          isDemo: true,
          updatedAt: new Date(),
        },
      })
      .returning({ id: organizers.id });

    const [savedEvent] = await database
      .insert(events)
      .values({
        organizerId: organizer.id,
        slug: event.slug,
        title: event.title,
        summary: event.summary,
        description: event.description,
        category: event.category,
        startsAt: new Date(event.startsAt),
        endsAt: event.endsAt ? new Date(event.endsAt) : null,
        venueName: event.venue.name,
        venueArea: event.venue.area,
        posterTheme: event.posterTheme,
        posterEyebrow: event.posterEyebrow,
        posterTitle: event.posterTitle,
        status: "published",
        isDemo: true,
      })
      .onConflictDoUpdate({
        target: events.slug,
        set: {
          organizerId: organizer.id,
          title: event.title,
          summary: event.summary,
          description: event.description,
          category: event.category,
          startsAt: new Date(event.startsAt),
          endsAt: event.endsAt ? new Date(event.endsAt) : null,
          venueName: event.venue.name,
          venueArea: event.venue.area,
          posterTheme: event.posterTheme,
          posterEyebrow: event.posterEyebrow,
          posterTitle: event.posterTitle,
          status: "published",
          isDemo: true,
          updatedAt: new Date(),
        },
      })
      .returning({ id: events.id });

    for (const ticket of event.ticketTypes) {
      await database
        .insert(ticketTypes)
        .values({
          eventId: savedEvent.id,
          name: ticket.name,
          priceNgn: ticket.price,
          quantity: ticket.quantity,
          salesStartAt: ticket.salesStartAt
            ? new Date(ticket.salesStartAt)
            : null,
          salesEndAt: ticket.salesEndAt ? new Date(ticket.salesEndAt) : null,
          minPerOrder: ticket.minPerOrder,
          maxPerOrder: ticket.maxPerOrder,
        })
        .onConflictDoUpdate({
          target: [ticketTypes.eventId, ticketTypes.name],
          set: {
            priceNgn: ticket.price,
            quantity: ticket.quantity,
            salesStartAt: ticket.salesStartAt
              ? new Date(ticket.salesStartAt)
              : null,
            salesEndAt: ticket.salesEndAt
              ? new Date(ticket.salesEndAt)
              : null,
            minPerOrder: ticket.minPerOrder,
            maxPerOrder: ticket.maxPerOrder,
            updatedAt: new Date(),
          },
        });
    }
  }

  console.info(`Seeded ${demoEvents.length} sample events on Neon branch "${branch}".`);
}

seedDevDatabase().catch((error: unknown) => {
  console.error("Neon dev seed failed:", error);
  process.exitCode = 1;
});
