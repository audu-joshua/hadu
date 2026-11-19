import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppLoader } from "@/components/app-loader";
import { CreateEventForm } from "@/features/events/components/create-event-form";
import { EventCreatorChrome } from "@/features/events/components/event-creator-chrome";

type CreateEventPageProps = {
  searchParams: Promise<{
    draft?: string | string[];
    step?: string | string[];
  }>;
};

export const metadata: Metadata = {
  title: "Create an event",
  description: "Start an event draft for your next gathering in Yola.",
};

export default async function CreateEventPage({
  searchParams,
}: CreateEventPageProps) {
  return (
    <Suspense fallback={<CreateEventFallback />}>
      <CreateEventContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CreateEventContent({
  searchParams,
}: CreateEventPageProps) {
  await connection();
  const { draft, step } = await searchParams;
  const draftId =
    typeof draft === "string" && isUuid(draft) ? draft : undefined;
  const initialStep =
    step === "2" ? 2 : step === "3" ? 3 : 1;

  return (
    <main className="event-creator-shell">
      <CreateEventForm draftId={draftId} initialStep={initialStep} />
    </main>
  );
}

function CreateEventFallback() {
  return (
    <main className="event-creator-shell">
      <div className="event-creator">
        <EventCreatorChrome
          backHref="/events"
          backLabel="Back to events"
          step={1}
        />
        <div aria-busy="true" className="event-creator-loading">
          <AppLoader
            label="Preparing your event form"
            size="small"
          />
        </div>
      </div>
    </main>
  );
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}
