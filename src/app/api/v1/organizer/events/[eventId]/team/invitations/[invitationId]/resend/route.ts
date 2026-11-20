import { getCurrentUser } from "@/server/auth/authorization";
import { after } from "next/server";
import {
  attemptEmailNotification,
  sendTeamInvitationEmail,
} from "@/server/email/notifications";
import { getTeamInvitationAppUrl } from "@/server/email/team-invitation-url";
import { resendTeamInvitation } from "@/server/events/organizer-team";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ eventId: string; invitationId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in to resend invitations." } },
      { status: 401 },
    );
  }

  try {
    const { eventId, invitationId } = await params;
    const invitation = await resendTeamInvitation(user.id, eventId, invitationId);
    after(() =>
      attemptEmailNotification("event-team-invitation-resend", () =>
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
      data: { status: "queued" },
      meta: { version: "v1" },
    });
  } catch (error) {
    return Response.json({
      error: {
        code: "INVITATION_NOT_RESENT",
        message: error instanceof Error ? error.message : "Could not resend invitation.",
      },
      meta: { version: "v1" },
    }, { status: 409 });
  }
}
