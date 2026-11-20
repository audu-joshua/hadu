import { getCurrentUser } from "@/server/auth/authorization";
import {
  revokeTeamMember,
  setTeamMemberStatus,
} from "@/server/events/organizer-team";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ eventId: string; memberId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: { code: "UNAUTHORIZED", message: "Sign in." } }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body || (body.status !== "active" && body.status !== "disabled")) {
    return Response.json({ error: { code: "INVALID_STATUS", message: "Choose active or disabled." } }, { status: 400 });
  }
  try {
    const { eventId, memberId } = await params;
    await setTeamMemberStatus(user.id, eventId, memberId, body.status);
    return Response.json({ data: { status: body.status }, meta: { version: "v1" } });
  } catch (error) {
    return Response.json({ error: { code: "MEMBER_NOT_UPDATED", message: error instanceof Error ? error.message : "Could not update member." } }, { status: 409 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ eventId: string; memberId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in." } },
      { status: 401 },
    );
  }
  try {
    const { eventId, memberId } = await params;
    await revokeTeamMember(user.id, eventId, memberId);
    return Response.json({
      data: { status: "revoked" },
      meta: { version: "v1" },
    });
  } catch (error) {
    return Response.json({
      error: {
        code: "MEMBER_NOT_REVOKED",
        message: error instanceof Error ? error.message : "Could not revoke team member.",
      },
      meta: { version: "v1" },
    }, { status: 409 });
  }
}
