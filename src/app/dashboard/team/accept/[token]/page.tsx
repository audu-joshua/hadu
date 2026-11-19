import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createTeamSession } from "@/server/auth/team-session";
import { acceptTeamInvitation } from "@/server/events/organizer-team";

export default async function TeamInviteAcceptPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await cookies();
  const { token } = await params;
  const result = await acceptTeamInvitation(token);
  if (!result) {
    redirect("/team/invitation-invalid");
  }
  await createTeamSession({
    eventId: result.eventId,
    memberId: result.memberId,
  }, result.expiresAt);
  redirect(`/team/check-in/${encodeURIComponent(result.eventId)}`);
}
