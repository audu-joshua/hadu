import {
  getOrganizerMemberships,
  getRequestUser,
} from "@/server/auth/authorization";

export async function GET(request: Request) {
  const user = await getRequestUser(request);
  if (!user) {
    return Response.json(
      { error: { code: "UNAUTHENTICATED", message: "Sign in to continue." } },
      { status: 401 },
    );
  }

  const membership = (await getOrganizerMemberships(user.id)).find(
    (item) => item.role === "owner" || item.role === "admin",
  );

  return Response.json({
    data: { contactPhone: membership?.organizerContactPhone ?? null },
    meta: { version: "v1" },
  });
}
