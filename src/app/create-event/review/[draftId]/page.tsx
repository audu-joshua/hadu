import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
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
    <main className="event-creator-shell">
      <p className="account-loading" aria-live="polite">
        Preparing your event preview…
      </p>
    </main>
  );
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}
