"use client";

import { useState } from "react";
import { ButtonSpinner } from "@/components/button-spinner";

type DelegatedMember = {
  event: {
    id: string;
    title: string;
    status: string;
    startsAt: Date;
    endsAt: Date | null;
    organizerName: string;
  };
  member: {
    id: string;
    email: string;
    status: "active" | "disabled";
    revoked: boolean;
  };
  checkInCount: number;
  checkIns: Array<{
    attendeeName: string;
    ticketName: string;
    checkedInAt: Date | null;
  }>;
  lockReason: "revoked" | "disabled" | "event_ended" | "event_cancelled" | null;
  accessExpiresAt: Date;
};

type PendingInvitation = {
  id: string;
  eventId: string;
  eventTitle: string;
  organizerName: string;
  expiresAt: Date;
  status: "pending" | "expired";
};

export function DelegatedTeamClient({
  invitations,
  members,
}: {
  invitations: PendingInvitation[];
  members: DelegatedMember[];
}) {
  const [pendingMemberId, setPendingMemberId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function openEvent(memberId: string) {
    setPendingMemberId(memberId);
    setError("");
    try {
      const response = await fetch(
        `/api/v1/team/members/${encodeURIComponent(memberId)}/session`,
        { method: "POST" },
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error?.message || "Could not open this event access.");
        return;
      }
      if (typeof body?.data?.path !== "string") {
        setError("The event access response was incomplete.");
        return;
      }
      window.location.assign(body.data.path);
    } catch {
      setError("Could not open this event access. Check your connection and try again.");
    } finally {
      setPendingMemberId(null);
    }
  }

  return (
    <div className="team-management">
      {error && <p className="team-message is-error" role="alert">{error}</p>}
      {members.length > 0 && (
        <section className="team-list-card" aria-labelledby="delegated-members-heading">
          <div className="team-list-heading">
            <p className="section-kicker">Accepted access</p>
            <h2 id="delegated-members-heading">Your event teams</h2>
          </div>
          {members.map((entry) => (
            <article className="delegated-team-card" key={entry.member.id}>
              <div className="delegated-team-heading">
                <div>
                  <strong>{entry.event.title}</strong>
                  <span>Invited by {entry.event.organizerName}</span>
                  <span>{entry.member.email}</span>
                </div>
                {entry.lockReason ? (
                  <span className="delegated-team-lock">
                    <LockIcon />
                    {lockLabel(entry.lockReason)}
                  </span>
                ) : (
                  <button
                    className="team-access-button"
                    disabled={pendingMemberId !== null}
                    onClick={() => void openEvent(entry.member.id)}
                    type="button"
                  >
                    {pendingMemberId === entry.member.id
                      ? <ButtonSpinner label="Opening event" />
                      : "Open check-in"}
                  </button>
                )}
              </div>
              <div className="delegated-team-stats">
                <strong>{entry.checkInCount}</strong>
                <span>guests checked in</span>
              </div>
              {entry.checkIns.length > 0 ? (
                <ul className="delegated-check-in-list">
                  {entry.checkIns.slice(0, 5).map((checkIn, index) => (
                    <li key={`${entry.member.id}-${checkIn.checkedInAt?.toISOString() ?? index}`}>
                      <strong>{checkIn.attendeeName}</strong>
                      <span>{checkIn.ticketName} · {formatCheckInTime(checkIn.checkedInAt)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="team-list-empty">Check-in activity will appear here.</p>
              )}
            </article>
          ))}
        </section>
      )}
      {invitations.length > 0 && (
        <section className="team-list-card" aria-labelledby="delegated-invites-heading">
          <div className="team-list-heading">
            <p className="section-kicker">Invitations</p>
            <h2 id="delegated-invites-heading">Waiting for you</h2>
          </div>
          {invitations.map((invitation) => (
            <article className="team-member-row" key={invitation.id}>
              <div>
                <strong>{invitation.eventTitle}</strong>
                <span>Invited by {invitation.organizerName}</span>
              </div>
              <span className="team-status-label">
                {invitation.status === "pending" ? "Accept from your invite email" : "Expired"}
              </span>
            </article>
          ))}
        </section>
      )}
      {members.length === 0 && invitations.length === 0 && (
        <section className="dashboard-empty-state">
          <h2>No delegated event access yet.</h2>
          <p>When an organizer invites this email address, the invitation will appear here.</p>
        </section>
      )}
    </div>
  );
}

function lockLabel(reason: DelegatedMember["lockReason"]) {
  if (reason === "revoked") return "Access revoked";
  if (reason === "disabled") return "Access disabled";
  if (reason === "event_cancelled") return "Event cancelled";
  return "Event ended";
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
