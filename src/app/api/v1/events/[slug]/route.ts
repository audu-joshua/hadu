import { getPublishedEventBySlug } from "@/server/events/service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const event = await getPublishedEventBySlug(slug);

  if (!event) {
    return Response.json(
      {
        error: {
          code: "EVENT_NOT_FOUND",
          message: "No published event was found for this slug.",
        },
        meta: { dataMode: "demo", version: "v1" },
      },
      { status: 404 },
    );
  }

  return Response.json({
    data: event,
    meta: { dataMode: "demo", version: "v1" },
  });
}
