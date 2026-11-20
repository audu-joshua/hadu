"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ButtonSpinner } from "@/components/button-spinner";

type TeamData = {
  event: { id: string; title: string };
  members: Array<{
    id: string;
    email: string;
    status: "active" | "disabled";
    checkIns: number;
    revoked: boolean;
  }>;
  invitations: Array<{
    id: string;
    email: string;
    status: "pending" | "accepted" | "revoked" | "expired";
  }>;
};

export function TeamClient({ team }: { team: TeamData }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  async function sendInvite() {
    setMessage("");
    setError("");
    setSendingInvite(true);
    try {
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
    } catch {
      setError("Could not send invitation. Check your connection and try again.");
    } finally {
      setSendingInvite(false);
    }
  }

  async function updateMember(memberId: string) {
    const member = team.members.find((item) => item.id === memberId);
    if (!member) return;
    setPendingAction(`status:${memberId}`);
    setMessage("");
    setError("");
    const status = member.status === "active" ? "disabled" : "active";
    try {
      const response = await fetch(`/api/v1/organizer/events/${encodeURIComponent(team.event.id)}/team/members/${encodeURIComponent(memberId)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error?.message || "Could not update team access.");
        return;
      }
      setMessage(status === "disabled" ? "Team access disabled." : "Team access restored.");
      router.refresh();
    } catch {
      setError("Could not update team access. Check your connection and try again.");
    } finally {
      setPendingAction(null);
    }
  }

  async function revokeInvitation(invitationId: string) {
    setPendingAction(`revoke-invite:${invitationId}`);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/v1/organizer/events/${encodeURIComponent(team.event.id)}/team/invitations/${encodeURIComponent(invitationId)}`, {
        method: "DELETE",
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error?.message || "Could not revoke invitation.");
        return;
      }
      setMessage("Invitation revoked.");
      router.refresh();
    } catch {
      setError("Could not revoke invitation. Check your connection and try again.");
    } finally {
      setPendingAction(null);
    }
  }

  async function resendInvitation(invitationId: string) {
    setPendingAction(`resend:${invitationId}`);
    setMessage("");
    setError("");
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
    } finally {
      setPendingAction(null);
    }
  }

  async function revokeTeamMember(memberId: string) {
    setPendingAction(`revoke-member:${memberId}`);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/v1/organizer/events/${encodeURIComponent(team.event.id)}/team/members/${encodeURIComponent(memberId)}`, {
        method: "DELETE",
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error?.message || "Could not revoke team access.");
        return;
      }
      setMessage("Team access revoked.");
      router.refresh();
    } catch {
      setError("Could not revoke team access. Check your connection and try again.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <section className="team-management">
      <div className="team-invite-card">
        <div>
          <p className="section-kicker">Invite check-in staff</p>
          <h2>{team.event.title}</h2>
          <p>Invite anyone by email. They can check in guests from the link without creating a Hadu account. Access ends after the event day or when revoked.</p>
        </div>
        <form className="team-invite-form" onSubmit={(event) => { event.preventDefault(); void sendInvite(); }}>
          <label htmlFor="team-email">Email address</label>
          <div>
            <input id="team-email" type="email" required value={email} onChange={(event) => setEmail(event.currentTarget.value)} placeholder="staff@example.com" />
            <button className="button-primary" disabled={sendingInvite} type="submit">
              {sendingInvite ? <ButtonSpinner label="Sending invitation" /> : "Send invite"}
            </button>
          </div>
        </form>
      </div>
      {(message || error) && <p className={error ? "team-message is-error" : "team-message"} role={error ? "alert" : "status"}>{error || message}</p>}
      <div className="team-list-card">
        <div className="team-list-heading"><p className="section-kicker">Active team</p><h2>{team.members.length} {team.members.length === 1 ? "member" : "members"}</h2></div>
        {team.members.length ? team.members.map((member) => (
          <article className="team-member-row" key={member.id}>
            <div><strong>{member.email}</strong><span>{member.revoked ? "Access revoked" : member.status === "active" ? "Check-in staff" : "Access disabled"}</span></div>
            <div className="team-member-stat"><strong>{member.checkIns}</strong><span>check-ins</span></div>
            <div className="team-invitation-actions">
              {!member.revoked && (
                <>
                  <button
                    className="team-access-button"
                    disabled={pendingAction !== null}
                    onClick={() => void updateMember(member.id)}
                    type="button"
                  >
                    {pendingAction === `status:${member.id}`
                      ? <ButtonSpinner label="Updating access" />
                      : member.status === "active" ? "Disable" : "Enable"}
                  </button>
                  <button
                    className="team-access-button is-disable"
                    disabled={pendingAction !== null}
                    onClick={() => void revokeTeamMember(member.id)}
                    type="button"
                  >
                    {pendingAction === `revoke-member:${member.id}`
                      ? <ButtonSpinner label="Revoking access" />
                      : "Revoke"}
                  </button>
                </>
              )}
            </div>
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
                  <button className="team-access-button" type="button" disabled={pendingAction !== null} onClick={() => void resendInvitation(invitation.id)}>
                    {pendingAction === `resend:${invitation.id}`
                      ? <ButtonSpinner label="Resending invitation" />
                      : "Resend"}
                  </button>
                  <button className="team-access-button is-disable" type="button" disabled={pendingAction !== null} onClick={() => void revokeInvitation(invitation.id)}>
                    {pendingAction === `revoke-invite:${invitation.id}`
                      ? <ButtonSpinner label="Revoking invitation" />
                      : "Revoke"}
                  </button>
                </div>
              ) : <span className="team-status-label">{invitation.status}</span>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
