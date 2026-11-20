import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { DashboardHeader } from "@/features/dashboard/components/dashboard-header";
import { DashboardNavigation } from "@/features/dashboard/components/dashboard-navigation";
import { DelegatedTeamClient } from "@/features/dashboard/components/delegated-team-client";
import { buildDashboardNotifications } from "@/features/dashboard/dashboard-notifications";
import { getCurrentUser, isPlatformAdmin } from "@/server/auth/authorization";
import { getOrganizerDashboardData } from "@/server/events/organizer-dashboard";
import { getDelegatedTeamData } from "@/server/events/organizer-team";

export const metadata: Metadata = {
  title: "Delegated event access",
  description: "View event check-in access shared with you.",
};
export const instant = false;

export default async function DelegatedTeamPage() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/auth/sign-in");

  const [dashboard, platformAdmin, delegated] = await Promise.all([
    getOrganizerDashboardData(user.id),
    isPlatformAdmin(user.id),
    getDelegatedTeamData(user.id, user.email, user.emailVerified),
  ]);

  return (
    <div className="organizer-dashboard-layout">
      <DashboardNavigation platformAdmin={platformAdmin} userName={user.name || "Organizer"} />
      <main className="organizer-dashboard-main">
        <div className="dashboard-content">
          <DashboardHeader
            notifications={buildDashboardNotifications(dashboard, false)}
            userId={user.id}
          />
          <header className="dashboard-heading">
            <div>
              <p className="section-kicker">Shared event access</p>
              <h1>Delegated access</h1>
              <p>Events where an organizer has invited you to help check guests in.</p>
            </div>
          </header>
          <DelegatedTeamClient
            invitations={delegated.invitations}
            members={delegated.members}
          />
        </div>
      </main>
    </div>
  );
}
