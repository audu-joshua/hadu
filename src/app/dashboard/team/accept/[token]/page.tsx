import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/authorization";
import { createTeamSession } from "@/server/auth/team-session";
import { acceptTeamInvitation } from "@/server/events/organizer-team";

export default async function TeamInviteAcceptPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await cookies();
  const [{ token }, user] = await Promise.all([params, getCurrentUser()]);
  const result = await acceptTeamInvitation(
    token,
    user
      ? { id: user.id, email: user.email, emailVerified: user.emailVerified }
      : undefined,
  );
  if (!result) {
    redirect("/team/invitation-invalid");
  }
  await createTeamSession({
    eventId: result.eventId,
    memberId: result.memberId,
  }, result.expiresAt);
  redirect(`/team/check-in/${encodeURIComponent(result.eventId)}`);
}
