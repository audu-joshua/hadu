import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TicketScanner } from "@/features/dashboard/components/ticket-scanner";
import { getTeamSession } from "@/server/auth/team-session";
import { getDatabase } from "@/server/db";
import { events, eventTeamMembers } from "@/server/db/schema";
import { and, eq } from "drizzle-orm";

export const metadata: Metadata = {
  title: "Event check-in",
  description: "Scan tickets for your invited event.",
};

export default async function TeamCheckInPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const session = await getTeamSession();
  if (!session || session.eventId !== eventId) {
    redirect("/team/invitation-invalid");
  }

  const [event] = await getDatabase()
    .select({ id: events.id, title: events.title })
    .from(events)
    .innerJoin(eventTeamMembers, eq(eventTeamMembers.eventId, events.id))
    .where(
      and(
        eq(events.id, eventId),
        eq(eventTeamMembers.status, "active"),
        eq(eventTeamMembers.id, session.memberId),
      ),
    )
    .limit(1);
  if (!event) {
    redirect("/team/invitation-invalid");
  }

  return (
    <main className="team-check-in-page">
      <section className="team-check-in-shell">
        <p className="section-kicker">Event team</p>
        <h1>{event.title}</h1>
        <p>Scan tickets for this event. No account or dashboard access is needed.</p>
        <TicketScanner eventId={event.id} />
      </section>
    </main>
  );
}
