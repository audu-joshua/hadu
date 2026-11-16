"use client";

import { CreateEventReview } from "./create-event-review";
import {
  EventCreatorDialog,
  useEventCreatorDialogClose,
} from "./event-creator-dialog";

export function CreateEventReviewModal({ draftId }: { draftId: string }) {
  return (
    <EventCreatorDialog ariaLabel="Preview your event">
      <CreateEventReviewWithClose draftId={draftId} />
    </EventCreatorDialog>
  );
}

function CreateEventReviewWithClose({ draftId }: { draftId: string }) {
  const closeDialog = useEventCreatorDialogClose();
  return <CreateEventReview draftId={draftId} onClose={closeDialog} />;
}
