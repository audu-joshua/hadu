import { getEndOfYolaDay } from "@/features/events/date-utils";

export type TeamAccessLockReason =
  | "revoked"
  | "disabled"
  | "event_ended"
  | "event_cancelled";

export function getTeamAccessLockReason(input: {
  eventStatus: string;
  eventStartsAt: Date;
  eventEndsAt: Date | null;
  memberStatus: "active" | "disabled";
  revoked: boolean;
  accessExpiresAt?: Date | null;
  now?: Date;
}): TeamAccessLockReason | null {
  if (input.revoked) return "revoked";
  if (input.memberStatus === "disabled") return "disabled";
  if (input.eventStatus === "cancelled" || input.eventStatus === "completed") {
    return input.eventStatus === "cancelled" ? "event_cancelled" : "event_ended";
  }
  if (
    (input.accessExpiresAt && input.accessExpiresAt <= (input.now ?? new Date())) ||
    getEndOfYolaDay(input.eventEndsAt ?? input.eventStartsAt) <=
    (input.now ?? new Date())
  ) {
    return "event_ended";
  }
  return null;
}

export function invitationMatchesAccount(input: {
  accountEmail: string;
  emailVerified: boolean;
  invitationEmail: string;
}) {
  return (
    input.emailVerified &&
    input.accountEmail.trim().toLowerCase() ===
      input.invitationEmail.trim().toLowerCase()
  );
}
