"use client";

import { useRouter } from "next/navigation";
import { CreateEventForm } from "./create-event-form";
import {
  EventCreatorDialog,
  useEventCreatorDialogClose,
} from "./event-creator-dialog";

export function CreateEventModal({
  draftId,
  initialStep,
}: {
  draftId?: string;
  initialStep?: 1 | 2 | 3;
}) {
  const { bfcacheId } = useRouter();

  return (
    <EventCreatorDialog ariaLabel="Create an event" key={bfcacheId}>
      <CreateEventFormWithClose draftId={draftId} initialStep={initialStep} />
    </EventCreatorDialog>
  );
}

function CreateEventFormWithClose({
  draftId,
  initialStep,
}: {
  draftId?: string;
  initialStep?: 1 | 2 | 3;
}) {
  const closeDialog = useEventCreatorDialogClose();
  return (
    <CreateEventForm
      draftId={draftId}
      initialStep={initialStep}
      onClose={closeDialog}
    />
  );
}
