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
  let result;
  try {
    result = await acceptTeamInvitation(token);
    await createTeamSession({
      eventId: result.eventId,
      memberId: result.memberId,
    }, result.expiresAt);
  } catch {
    redirect("/team/invitation-invalid");
  }
  redirect(`/team/check-in/${encodeURIComponent(result.eventId)}`);
}
