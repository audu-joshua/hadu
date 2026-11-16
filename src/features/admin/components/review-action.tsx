"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ButtonSpinner } from "@/components/button-spinner";

type ReviewActionProps = {
  targetType: "event" | "organizer";
  targetId: string;
};

export function ReviewAction({ targetType, targetId }: ReviewActionProps) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [pendingDecision, setPendingDecision] = useState<
    "approve" | "verify" | "request_changes" | "reject" | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(
    decision: "approve" | "verify" | "request_changes" | "reject",
  ) {
    setPendingDecision(decision);
    setError(null);
    try {
      const response = await fetch(
        `/api/v1/admin/${targetType === "event" ? "events" : "organizers"}/${encodeURIComponent(targetId)}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ decision, note }),
        },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        setError(getApiErrorMessage(result));
        return;
      }

      setNote("");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The review decision could not be saved.",
      );
    } finally {
      setPendingDecision(null);
    }
  }

  const approvalDecision = targetType === "event" ? "approve" : "verify";

  return (
    <div className="admin-review-controls">
      <label>
        Review note
        <textarea
          maxLength={1000}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Required when requesting changes or rejecting."
          value={note}
        />
      </label>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <div className="admin-review-buttons">
        <button
          className="button-primary"
          disabled={pendingDecision !== null}
          onClick={() => decide(approvalDecision)}
          type="button"
        >
          {pendingDecision === approvalDecision ? (
            <ButtonSpinner
              label={
                targetType === "event"
                  ? "Approving event"
                  : "Verifying organizer"
              }
            />
          ) : targetType === "event" ? (
            "Approve event"
          ) : (
            "Verify organizer"
          )}
        </button>
        <button
          className="dashboard-event-action"
          disabled={pendingDecision !== null || !note.trim()}
          onClick={() => decide("request_changes")}
          type="button"
        >
          {pendingDecision === "request_changes" ? (
            <ButtonSpinner label="Requesting changes" />
          ) : (
            "Request changes"
          )}
        </button>
        <button
          className="admin-reject-button"
          disabled={pendingDecision !== null || !note.trim()}
          onClick={() => decide("reject")}
          type="button"
        >
          {pendingDecision === "reject" ? (
            <ButtonSpinner label="Rejecting submission" />
          ) : (
            "Reject"
          )}
        </button>
      </div>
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

  return "The review decision could not be saved.";
}
