import {
  getCurrentUser,
  getOrganizerMemberList,
  getOrganizerMembership,
  getRequestUser,
} from "@/server/auth/authorization";

const ORGANIZER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ organizerId: string }> },
) {
  const { organizerId } = await params;
  if (!ORGANIZER_ID_PATTERN.test(organizerId)) {
    return Response.json(
      {
        error: {
          code: "INVALID_ORGANIZER_ID",
          message: "The organizer ID must be a UUID.",
        },
      },
      { status: 400 },
    );
  }

  const user = request.headers.has("authorization")
    ? await getRequestUser(request)
    : await getCurrentUser();
  if (!user) {
    return Response.json(
      { error: { code: "UNAUTHENTICATED", message: "Sign in to continue." } },
      { status: 401 },
    );
  }

  const membership = await getOrganizerMembership(user.id, organizerId);
  if (!membership || !["owner", "admin"].includes(membership.role)) {
    return Response.json(
      {
        error: {
          code: "ORGANIZER_ACCESS_DENIED",
          message: "You do not have permission to view this organizer's members.",
        },
      },
      { status: 403 },
    );
  }

  return Response.json({
    data: {
      organizerId,
      members: await getOrganizerMemberList(organizerId),
    },
    meta: { version: "v1" },
  });
}
