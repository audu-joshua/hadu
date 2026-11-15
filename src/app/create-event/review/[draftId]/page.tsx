import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppLoader } from "@/components/app-loader";
import { CreateEventReview } from "@/features/events/components/create-event-review";

type CreateEventReviewPageProps = {
  params: Promise<{ draftId: string }>;
};

export const metadata: Metadata = {
  title: "Preview your event",
  description: "Review your private event draft before saving it.",
};

export default function CreateEventReviewPage({
  params,
}: CreateEventReviewPageProps) {
  return (
    <Suspense fallback={<ReviewLoading />}>
      <CreateEventReviewContent params={params} />
    </Suspense>
  );
}

async function CreateEventReviewContent({
  params,
}: CreateEventReviewPageProps) {
  await connection();
  const { draftId } = await params;
  if (!isUuid(draftId)) {
    notFound();
  }

  return (
    <main className="event-creator-shell">
      <CreateEventReview draftId={draftId} />
    </main>
  );
}

function ReviewLoading() {
  return (
    <main aria-busy="true" className="event-creator-shell">
      <AppLoader
        className="app-loader--fill"
        label="Preparing your event preview"
      />
    </main>
  );
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}
