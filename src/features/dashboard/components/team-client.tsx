"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ButtonSpinner } from "@/components/button-spinner";

type TeamData = {
  event: { id: string; title: string };
  members: Array<{ id: string; email: string; status: "active" | "disabled"; checkIns: number }>;
  invitations: Array<{ id: string; email: string; status: "pending" | "accepted" | "revoked" | "expired" }>;
};

export function TeamClient({ team }: { team: TeamData }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function sendInvite() {
    setMessage(""); setError("");
    startTransition(async () => {
      const response = await fetch(`/api/v1/organizer/events/${encodeURIComponent(team.event.id)}/team`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error?.message || "Could not send invitation.");
        return;
      }
      setEmail("");
      setMessage("Invitation created. Email delivery is being attempted.");
      router.refresh();
    });
  }

  return (
    <section className="team-management">
      <div className="team-invite-card">
        <div>
          <p className="section-kicker">Invite check-in staff</p>
          <h2>{team.event.title}</h2>
          <p>Staff can scan and check in tickets for this event only. Maximum: three active or pending invites.</p>
        </div>
        <form className="team-invite-form" onSubmit={(event) => { event.preventDefault(); sendInvite(); }}>
          <label htmlFor="team-email">Email address</label>
          <div>
            <input id="team-email" type="email" required value={email} onChange={(event) => setEmail(event.currentTarget.value)} placeholder="staff@example.com" />
            <button className="button-primary" disabled={pending} type="submit">
              {pending ? <ButtonSpinner label="Sending invitation" /> : "Send invite"}
            </button>
          </div>
        </form>
      </div>
      {(message || error) && <p className={error ? "team-message is-error" : "team-message"}>{error || message}</p>}
      <div className="team-list-card">
        <div className="team-list-heading"><p className="section-kicker">Active team</p><h2>{team.members.length} {team.members.length === 1 ? "member" : "members"}</h2></div>
        {team.members.length ? team.members.map((member) => (
          <article className="team-member-row" key={member.id}>
            <div><strong>{member.email}</strong><span>{member.status === "active" ? "Check-in staff" : "Access disabled"}</span></div>
            <div className="team-member-stat"><strong>{member.checkIns}</strong><span>check-ins</span></div>
            <button className="team-access-button" type="button" onClick={() => updateMember(member.id)}>{member.status === "active" ? "Disable" : "Enable"}</button>
          </article>
        )) : <p className="team-list-empty">No team members have joined this event yet.</p>}
      </div>
      {team.invitations.length > 0 && (
        <div className="team-list-card">
          <div className="team-list-heading"><p className="section-kicker">Invitations</p><h2>Pending and recent</h2></div>
          {team.invitations.map((invitation) => (
            <article className="team-member-row" key={invitation.id}>
              <div><strong>{invitation.email}</strong><span>{invitation.status}</span></div>
              {invitation.status === "pending" ? (
                <div className="team-invitation-actions">
                  <button className="team-access-button" type="button" disabled={pending} onClick={() => resendInvitation(invitation.id)}>Resend</button>
                  <button className="team-access-button is-disable" type="button" disabled={pending} onClick={() => revokeInvitation(invitation.id)}>Revoke</button>
                </div>
              ) : <span className="team-status-label">{invitation.status}</span>}
            </article>
          ))}
        </div>
      )}
    </section>
  );

  function updateMember(memberId: string) {
    const member = team.members.find((item) => item.id === memberId);
    if (!member) return;
    const status = member.status === "active" ? "disabled" : "active";
    startTransition(async () => {
      await fetch(`/api/v1/organizer/events/${encodeURIComponent(team.event.id)}/team/members/${encodeURIComponent(memberId)}`, {
        method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }),
      });
      router.refresh();
    });
  }

  function revokeInvitation(invitationId: string) {
    startTransition(async () => {
      await fetch(`/api/v1/organizer/events/${encodeURIComponent(team.event.id)}/team/invitations/${encodeURIComponent(invitationId)}`, { method: "DELETE" });
      router.refresh();
    });
  }

  function resendInvitation(invitationId: string) {
    setMessage("");
    setError("");
    startTransition(async () => {
      try {
        const response = await fetch(`/api/v1/organizer/events/${encodeURIComponent(team.event.id)}/team/invitations/${encodeURIComponent(invitationId)}/resend`, {
          method: "POST",
        });
        const body = await response.json().catch(() => null);
        if (!response.ok) {
          setError(body?.error?.message || "Could not resend invitation.");
          return;
        }
        setMessage("A fresh invitation link is queued for email delivery.");
      } catch {
        setError("Could not resend invitation. Check your connection and try again.");
      }
    });
  }
}
