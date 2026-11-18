import { getCurrentUser } from "@/server/auth/authorization";
import { revokeTeamInvitation } from "@/server/events/organizer-team";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ eventId: string; invitationId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: { code: "UNAUTHORIZED", message: "Sign in." } }, { status: 401 });
  try {
    const { eventId, invitationId } = await params;
    await revokeTeamInvitation(user.id, eventId, invitationId);
    return Response.json({ data: { status: "revoked" }, meta: { version: "v1" } });
  } catch (error) {
    return Response.json({ error: { code: "INVITATION_NOT_REVOKED", message: error instanceof Error ? error.message : "Could not revoke invitation." } }, { status: 409 });
  }
}
