import { getCurrentUser } from "@/server/auth/authorization";
import { after } from "next/server";
import {
  attemptEmailNotification,
  sendTeamInvitationEmail,
} from "@/server/email/notifications";
import { getTeamInvitationAppUrl } from "@/server/email/team-invitation-url";
import { inviteOrganizerTeamMember } from "@/server/events/organizer-team";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ eventId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHORIZED", "Sign in to invite team members.");
  const body = await request.json().catch(() => null);
  if (!body || typeof body.email !== "string") {
    return apiError(400, "INVALID_EMAIL", "Provide a valid email address.");
  }
  try {
    const { eventId } = await params;
    const invitation = await inviteOrganizerTeamMember(user.id, eventId, body.email);
    after(() =>
      attemptEmailNotification("event-team-invitation", () =>
        sendTeamInvitationEmail({
          email: invitation.email,
          event: invitation.eventTitle,
          expiresAt: invitation.expiresAt,
          invitationToken: invitation.token,
          invitedByName: user.name || user.email,
          appUrl: getTeamInvitationAppUrl(request.url),
        }),
      ),
    );
    return Response.json({
      data: {
        email: invitation.email,
        acceptPath: `/dashboard/team/accept/${invitation.token}`,
        expiresAt: invitation.expiresAt,
      },
      meta: { version: "v1" },
    });
  } catch (error) {
    return apiError(409, "INVITATION_NOT_CREATED", error instanceof Error ? error.message : "Could not invite this member.");
  }
}

function apiError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message }, meta: { version: "v1" } }, { status });
}
