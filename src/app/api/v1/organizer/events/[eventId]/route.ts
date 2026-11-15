import { updateEventDraft } from "@/server/events/create-handler";

type EventRouteContext = {
  params: Promise<{ eventId: string }>;
};

export async function PATCH(request: Request, { params }: EventRouteContext) {
  const { eventId } = await params;
  if (!isUuid(eventId)) {
    return Response.json(
      {
        error: {
          code: "INVALID_EVENT_ID",
          message: "The event identifier is invalid.",
        },
        meta: { version: "v1" },
      },
      { status: 400 },
    );
  }

  return updateEventDraft(request, eventId);
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}
