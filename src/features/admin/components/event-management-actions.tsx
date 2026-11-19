"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ButtonSpinner } from "@/components/button-spinner";

type EventManagementActionsProps = {
  eventId: string;
  eventTitle: string;
  status: string;
  orderCount: number;
};

export function EventManagementActions({
  eventId,
  eventTitle,
  status,
  orderCount,
}: EventManagementActionsProps) {
  const router = useRouter();
  const [pendingAction, setPendingAction] = useState<
    "pause" | "resume" | "delete" | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  async function runAction(action: "pause" | "resume" | "delete") {
    const confirmation =
      action === "delete"
        ? `Permanently delete "${eventTitle}"? This is only allowed when it has no orders.`
        : action === "pause"
          ? `Pause "${eventTitle}"? It will disappear from public discovery and new checkouts will be blocked.`
          : `Resume "${eventTitle}"? It will become public and checkout will be enabled again.`;
    if (!window.confirm(confirmation)) {
      return;
    }

    setPendingAction(action);
    setError(null);
    try {
      const response = await fetch(
        `/api/v1/admin/events/${encodeURIComponent(eventId)}`,
        action === "delete"
          ? { method: "DELETE" }
          : {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ action }),
            },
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
          : "The event action could not be completed.",
      );
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <div className="admin-event-management-actions">
      {status === "published" && (
        <button
          className="button-secondary"
          disabled={pendingAction !== null}
          onClick={() => runAction("pause")}
          type="button"
        >
          {pendingAction === "pause" ? (
            <ButtonSpinner label="Pausing event" />
          ) : (
            "Pause"
          )}
        </button>
      )}
      {status === "paused" && (
        <button
          className="button-secondary"
          disabled={pendingAction !== null}
          onClick={() => runAction("resume")}
          type="button"
        >
          {pendingAction === "resume" ? (
            <ButtonSpinner label="Resuming event" />
          ) : (
            "Resume"
          )}
        </button>
      )}
      {orderCount === 0 ? (
        <button
          className="admin-event-delete-button"
          disabled={pendingAction !== null}
          onClick={() => runAction("delete")}
          type="button"
        >
          {pendingAction === "delete" ? (
            <ButtonSpinner label="Deleting event" />
          ) : (
            "Delete"
          )}
        </button>
      ) : (
        <span className="admin-event-delete-note">
          Delete unavailable · {orderCount.toLocaleString("en-NG")}{" "}
          {orderCount === 1 ? "order" : "orders"}
        </span>
      )}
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

  return "The event action could not be completed.";
}
