import { Suspense } from "react";
import { AppLoader } from "@/components/app-loader";
import { CreateEventModal } from "@/features/events/components/create-event-modal";

type CreateEventModalPageProps = {
  searchParams: Promise<{
    draft?: string | string[];
    step?: string | string[];
  }>;
};

export default function CreateEventModalPage({
  searchParams,
}: CreateEventModalPageProps) {
  return (
    <Suspense
      fallback={
        <AppLoader
          className="app-loader--overlay"
          label="Opening event creator"
          size="medium"
          variant="dark"
        />
      }
    >
      <CreateEventModalContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CreateEventModalContent({
  searchParams,
}: CreateEventModalPageProps) {
  const { draft, step } = await searchParams;
  const draftId =
    typeof draft === "string" && isEventDraftId(draft) ? draft : undefined;
  const initialStep = step === "2" ? 2 : step === "3" ? 3 : 1;

  return <CreateEventModal draftId={draftId} initialStep={initialStep} />;
}

function isEventDraftId(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}
