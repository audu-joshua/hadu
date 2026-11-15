import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppLoader } from "@/components/app-loader";
import { CreateEventForm } from "@/features/events/components/create-event-form";
import { getCurrentUser } from "@/server/auth/authorization";
import { getEditableOrganizerEvent } from "@/server/events/organizer-dashboard";

type EditEventPageProps = {
  params: Promise<{ eventId: string }>;
};

export const metadata: Metadata = {
  title: "Edit event draft",
  description: "Update the details of your private event draft.",
};

export default function EditEventPage({ params }: EditEventPageProps) {
  return (
    <Suspense
      fallback={
        <main>
          <AppLoader
            className="app-loader--screen"
            label="Loading your event draft"
          />
        </main>
      }
    >
      <EditEventContent params={params} />
    </Suspense>
  );
}

async function EditEventContent({ params }: EditEventPageProps) {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/sign-in");
  }

  const { eventId } = await params;
  if (!isUuid(eventId)) {
    notFound();
  }

  const draft = await getEditableOrganizerEvent(user.id, eventId);
  if (!draft) {
    notFound();
  }

  return (
    <CreateEventForm
      closeHref="/dashboard"
      draftId={draft.draftId}
      initialDraft={draft}
      key={draft.savedEvent?.id}
    />
  );
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}
