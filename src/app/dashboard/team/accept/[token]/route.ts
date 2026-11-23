import { getCurrentUser } from "@/server/auth/authorization";
import { createTeamSession } from "@/server/auth/team-session";
import { acceptTeamInvitation } from "@/server/events/organizer-team";

type RouteContext = {
  params: Promise<{ token: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  const [{ token }, user] = await Promise.all([params, getCurrentUser()]);
  const result = await acceptTeamInvitation(
    token,
    user
      ? { id: user.id, email: user.email, emailVerified: user.emailVerified }
      : undefined,
  );

  if (!result) {
    return redirectWithoutCaching("/team/invitation-invalid");
  }

  await createTeamSession(
    { eventId: result.eventId, memberId: result.memberId },
    result.expiresAt,
  );
  return redirectWithoutCaching(
    `/team/check-in/${encodeURIComponent(result.eventId)}`,
  );
}

function redirectWithoutCaching(destination: string) {
  return new Response(null, {
    status: 303,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      Location: destination,
    },
  });
}
