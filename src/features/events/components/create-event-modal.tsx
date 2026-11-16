"use client";

import { CreateEventForm } from "./create-event-form";
import {
  EventCreatorDialog,
  useEventCreatorDialogClose,
} from "./event-creator-dialog";

export function CreateEventModal({ draftId }: { draftId?: string }) {
  return (
    <EventCreatorDialog ariaLabel="Create an event">
      <CreateEventFormWithClose draftId={draftId} />
    </EventCreatorDialog>
  );
}

function CreateEventFormWithClose({ draftId }: { draftId?: string }) {
  const closeDialog = useEventCreatorDialogClose();
  return <CreateEventForm draftId={draftId} onClose={closeDialog} />;
}
