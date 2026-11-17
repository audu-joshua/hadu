import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppLoader } from "@/components/app-loader";
import { CreateEventReviewModal } from "@/features/events/components/create-event-review-modal";

type CreateEventReviewModalPageProps = {
  params: Promise<{ draftId: string }>;
};

export default function CreateEventReviewModalPage({
  params,
}: CreateEventReviewModalPageProps) {
  return (
    <Suspense
      fallback={
        <AppLoader
          className="app-loader--overlay"
          label="Preparing your event preview"
          size="medium"
          variant="dark"
        />
      }
    >
      <CreateEventReviewModalContent params={params} />
    </Suspense>
  );
}

async function CreateEventReviewModalContent({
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
