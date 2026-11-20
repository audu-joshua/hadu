import { getCurrentUser } from "@/server/auth/authorization";
import { createTeamSession } from "@/server/auth/team-session";
import { acceptTeamInvitation } from "@/server/events/organizer-team";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const user = await getCurrentUser();
  const result = await acceptTeamInvitation(
    token,
    user
      ? { id: user.id, email: user.email, emailVerified: user.emailVerified }
      : undefined,
  );
  if (!result) {
    return Response.json({
      error: {
        code: "INVITATION_NOT_ACTIVE",
        message: "This invitation is no longer active.",
      },
    }, { status: 410 });
  }
  await createTeamSession({
    eventId: result.eventId,
    memberId: result.memberId,
  }, result.expiresAt);
  return Response.json({ data: { eventId: result.eventId }, meta: { version: "v1" } });
}
