import {
  getCurrentUser,
  getOrganizerMemberships,
  getRequestUser,
} from "@/server/auth/authorization";

export async function GET(request: Request) {
  const user = request.headers.has("authorization")
    ? await getRequestUser(request)
    : await getCurrentUser();

  if (!user) {
    return Response.json(
      { error: { code: "UNAUTHENTICATED", message: "Sign in to continue." } },
      { status: 401 },
    );
  }

  const organizers = await getOrganizerMemberships(user.id);

  return Response.json({
    data: {
      user: { id: user.id },
      organizers,
    },
    meta: { version: "v1" },
  });
}
