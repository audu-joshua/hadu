"use client";

import { useRouter } from "next/navigation";
import { CreateEventReview } from "./create-event-review";
import {
  EventCreatorDialog,
  useEventCreatorDialogClose,
} from "./event-creator-dialog";

export function CreateEventReviewModal({ draftId }: { draftId: string }) {
  const { bfcacheId } = useRouter();

  return (
    <EventCreatorDialog ariaLabel="Preview your event" key={bfcacheId}>
      <CreateEventReviewWithClose draftId={draftId} />
    </EventCreatorDialog>
  );
}

function CreateEventReviewWithClose({ draftId }: { draftId: string }) {
  const closeDialog = useEventCreatorDialogClose();
  return <CreateEventReview draftId={draftId} onClose={closeDialog} />;
}
