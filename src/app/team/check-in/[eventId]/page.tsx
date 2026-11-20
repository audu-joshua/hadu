import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TicketScanner } from "@/features/dashboard/components/ticket-scanner";
import { getTeamSession } from "@/server/auth/team-session";
import { getTeamMemberDashboardData } from "@/server/events/organizer-team";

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

  const team = await getTeamMemberDashboardData(eventId, session.memberId);
  if (!team) {
    redirect("/team/invitation-invalid");
  }

  if (team.lockReason) {
    return (
      <main className="team-invitation-invalid">
        <section className="team-invitation-invalid-card">
          <span aria-hidden="true" className="team-invitation-icon">
            <LockIcon />
          </span>
          <p className="section-kicker">Event team access</p>
          <h1>{lockTitle(team.lockReason)}</h1>
          <p>{lockDescription(team.lockReason)}</p>
        </section>
      </main>
    );
  }

  return (
    <main className="team-check-in-page">
      <section className="team-check-in-shell">
        <p className="section-kicker">Event team</p>
        <h1>{team.event.title}</h1>
        <p>Invited by {team.event.organizerName}. Access ends after the event day.</p>
        <p>Scan tickets for this event. No account or dashboard access is needed.</p>
        <div className="team-check-in-stats">
          <strong>{team.checkInCount.toLocaleString("en-NG")}</strong>
          <span>guests checked in</span>
        </div>
        <TicketScanner eventId={team.event.id} />
        <section className="team-check-in-history" aria-labelledby="team-check-in-history-title">
          <div className="team-list-heading">
            <p className="section-kicker">Your activity</p>
            <h2 id="team-check-in-history-title">Recently checked in</h2>
          </div>
          {team.checkIns.length ? (
            <ul className="delegated-check-in-list">
              {team.checkIns.map((checkIn, index) => (
                <li key={`${checkIn.checkedInAt?.toISOString() ?? "unknown"}-${index}`}>
                  <strong>{checkIn.attendeeName}</strong>
                  <span>
                    {checkIn.ticketName} · {formatCheckInTime(checkIn.checkedInAt)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="team-list-empty">Your check-ins will appear here.</p>
          )}
        </section>
      </section>
    </main>
  );
}

function lockTitle(reason: string) {
  if (reason === "revoked") return "This invite was revoked";
  if (reason === "disabled") return "This access is disabled";
  if (reason === "event_cancelled") return "This event was cancelled";
  return "This event has ended";
}

function lockDescription(reason: string) {
  if (reason === "revoked") return "The organizer has removed your check-in access.";
  if (reason === "disabled") return "The organizer has temporarily disabled your access.";
  if (reason === "event_cancelled") return "Check-in access is no longer available for this event.";
  return "Check-in access ended at the close of the event day.";
}

function formatCheckInTime(value: Date | null) {
  if (!value) return "Time unavailable";
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(value);
}

function LockIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 16 16">
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}
