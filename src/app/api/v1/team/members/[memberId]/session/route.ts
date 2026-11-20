import { getCurrentUser } from "@/server/auth/authorization";
import { createTeamSession } from "@/server/auth/team-session";
import { getDelegatedTeamData } from "@/server/events/organizer-team";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ memberId: string }> },
) {
  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin) {
    return Response.json(
      { error: { code: "ORIGIN_NOT_ALLOWED", message: "This request origin is not allowed." } },
      { status: 403 },
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in to open delegated access." } },
      { status: 401 },
    );
  }

  const { memberId } = await params;
  const delegated = await getDelegatedTeamData(
    user.id,
    user.email,
    user.emailVerified,
  );
  const member = delegated.members.find((entry) => entry.member.id === memberId);
  if (!member) {
    return Response.json(
      { error: { code: "TEAM_ACCESS_NOT_FOUND", message: "This event team access was not found." } },
      { status: 404 },
    );
  }
  if (member.lockReason) {
    return Response.json(
      { error: { code: "TEAM_ACCESS_LOCKED", message: lockMessage(member.lockReason) } },
      { status: 409 },
    );
  }

  await createTeamSession(
    { eventId: member.event.id, memberId: member.member.id },
    member.accessExpiresAt,
  );
  return Response.json({
    data: { path: `/team/check-in/${encodeURIComponent(member.event.id)}` },
    meta: { version: "v1" },
  });
}

function lockMessage(reason: string) {
  if (reason === "revoked") return "The organizer revoked this event access.";
  if (reason === "disabled") return "The organizer disabled this event access.";
  if (reason === "event_cancelled") return "This event was cancelled.";
  return "This event access has ended.";
}
