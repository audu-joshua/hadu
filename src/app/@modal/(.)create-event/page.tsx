import { Suspense } from "react";
import { CreateEventModal } from "@/features/events/components/create-event-modal";

type CreateEventModalPageProps = {
  searchParams: Promise<{ draft?: string | string[] }>;
};

export default function CreateEventModalPage({
  searchParams,
}: CreateEventModalPageProps) {
  return (
    <Suspense fallback={null}>
      <CreateEventModalContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CreateEventModalContent({
  searchParams,
}: CreateEventModalPageProps) {
  const { draft } = await searchParams;
  const draftId =
    typeof draft === "string" && isEventDraftId(draft) ? draft : undefined;

  return <CreateEventModal draftId={draftId} />;
}

function isEventDraftId(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}
