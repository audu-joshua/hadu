import { createTeamSession } from "@/server/auth/team-session";
import { acceptTeamInvitation } from "@/server/events/organizer-team";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    const result = await acceptTeamInvitation(token);
    await createTeamSession({
      eventId: result.eventId,
      memberId: result.memberId,
    }, result.expiresAt);
    return Response.json({ data: { eventId: result.eventId }, meta: { version: "v1" } });
  } catch (error) {
    return Response.json({ error: { code: "INVITATION_NOT_ACCEPTED", message: error instanceof Error ? error.message : "Could not accept invitation." } }, { status: 409 });
  }
}
