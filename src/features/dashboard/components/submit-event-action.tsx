"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ButtonSpinner } from "@/components/button-spinner";

export function SubmitEventAction({
  eventId,
  status,
}: {
  eventId: string;
  status: "draft" | "changes_requested";
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/v1/organizer/events/${encodeURIComponent(eventId)}/submit`,
        { method: "POST" },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        setError(getApiErrorMessage(result));
        return;
      }

      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The event could not be submitted. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="dashboard-submit-action">
      <button
        className="dashboard-event-action"
        disabled={pending}
        onClick={submit}
        type="button"
      >
        {pending ? (
          <ButtonSpinner label="Submitting event for review" />
        ) : status === "changes_requested" ? (
          "Resubmit for review"
        ) : (
          "Submit for review"
        )}
      </button>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function getApiErrorMessage(value: unknown) {
  if (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "object" &&
    value.error !== null &&
    "message" in value.error &&
    typeof value.error.message === "string"
  ) {
    return value.error.message;
  }

  return "The event could not be submitted. Please try again.";
}
