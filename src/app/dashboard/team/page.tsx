import type { Metadata } from "next";
import { TeamClient } from "@/features/dashboard/components/team-client";
import { TeamEventSelect } from "@/features/dashboard/components/team-event-select";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { DashboardHeader } from "@/features/dashboard/components/dashboard-header";
import { DashboardNavigation } from "@/features/dashboard/components/dashboard-navigation";
import { buildDashboardNotifications } from "@/features/dashboard/dashboard-notifications";
import { getCurrentUser, isPlatformAdmin } from "@/server/auth/authorization";
import { getOrganizerDashboardData } from "@/server/events/organizer-dashboard";
import { getOrganizerTeamData, getOrganizerTeamEvents } from "@/server/events/organizer-team";

export const metadata: Metadata = { title: "Event team", description: "Manage event check-in team access." };
export const instant = false;

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ eventId?: string }> }) {
  await connection();
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/auth/sign-in");
  const [dashboard, platformAdmin, events] = await Promise.all([
    getOrganizerDashboardData(user.id),
    isPlatformAdmin(user.id),
    getOrganizerTeamEvents(user.id),
  ]);
  const selected = events.find((event) => event.id === params.eventId) ?? events[0];
  const team = selected ? await getOrganizerTeamData(user.id, selected.id) : null;

  return (
    <div className="organizer-dashboard-layout">
      <DashboardNavigation platformAdmin={platformAdmin} userName={user.name || "Organizer"} />
      <main className="organizer-dashboard-main">
        <div className="dashboard-content">
          <DashboardHeader notifications={buildDashboardNotifications(dashboard, false)} userId={user.id} />
          <header className="dashboard-heading">
            <div><p className="section-kicker">Organizer workspace</p><h1>Event team</h1><p>Invite check-in staff to one event.</p></div>
          </header>
          {events.length === 0 ? (
            <section className="dashboard-empty-state"><h2>No published events available.</h2><p>Team access appears when one of your events is published.</p></section>
          ) : (
            <>
              <TeamEventSelect
                eventId={selected?.id ?? ""}
                events={events}
              />
              {team && <TeamClient team={team} />}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
