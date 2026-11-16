import { notFound } from "next/navigation";
import { CreateEventReviewModal } from "@/features/events/components/create-event-review-modal";

type CreateEventReviewModalPageProps = {
  params: Promise<{ draftId: string }>;
};

export default async function CreateEventReviewModalPage({
  params,
}: CreateEventReviewModalPageProps) {
  const { draftId } = await params;
  if (!isUuid(draftId)) {
    notFound();
  }

  return <CreateEventReviewModal draftId={draftId} />;
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}
