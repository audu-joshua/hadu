"use client";

import { BrowserQRCodeReader } from "@zxing/browser";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const RESULT_DISPLAY_MS = 3000;
const TOAST_DISPLAY_MS = 5000;

type ScanFeedback = {
  tone: "success" | "warning" | "error";
  title: string;
  detail: string;
};

export function TicketScanner({ eventId }: { eventId: string }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const submittingRef = useRef(false);
  const startingCameraRef = useRef(false);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [cameraStatus, setCameraStatus] = useState<
    "idle" | "starting" | "active"
  >("idle");
  const [manualCode, setManualCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [lastScan, setLastScan] = useState<ScanFeedback | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(
    () => () => {
      controlsRef.current?.stop();
      clearFeedbackTimer();
      clearToastTimer();
    },
    [],
  );

  function clearFeedbackTimer() {
    if (feedbackTimerRef.current !== null) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }

  function clearToastTimer() {
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }

  function showToast(message: string) {
    clearToastTimer();
    setToast(message);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, TOAST_DISPLAY_MS);
  }

  function stopCamera() {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setCameraStatus("idle");
  }

  function resumeScanning() {
    clearFeedbackTimer();
    setFeedback(null);
    void startCamera();
  }

  function showScanOutcome(outcome: ScanFeedback) {
    setLastScan(outcome);
    if (!dialogRef.current?.open) {
      return;
    }

    setFeedback(outcome);
    if (outcome.tone === "success") {
      clearToastTimer();
      setToast(null);
    } else {
      showToast(`${outcome.title}. ${outcome.detail}`);
    }

    clearFeedbackTimer();
    feedbackTimerRef.current = setTimeout(() => {
      feedbackTimerRef.current = null;
      setFeedback(null);
      if (dialogRef.current?.open) {
        void startCamera();
      }
    }, RESULT_DISPLAY_MS);
  }

  async function checkInTicket(qrToken: string) {
    const token = qrToken.trim();
    if (!token || submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    stopCamera();
    setIsSubmitting(true);
    clearFeedbackTimer();
    setFeedback(null);

    try {
      const response = await fetch(
        `/api/v1/organizer/events/${encodeURIComponent(eventId)}/check-ins`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ qrToken: token }),
        },
      );
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        throw new Error(
          "We could not verify this ticket. Check your connection and try again.",
        );
      }
      const data = isRecord(body) && isRecord(body.data) ? body.data : null;

      if (!response.ok) {
        const error =
          isRecord(body) && isRecord(body.error) ? body.error : null;
        throw new Error(
          error && typeof error.message === "string"
            ? error.message
            : "We could not verify this ticket. Check your connection and try again.",
        );
      }

      if (
        !data ||
        (data.status !== "checked_in" &&
          data.status !== "already_checked_in") ||
        typeof data.ticketName !== "string" ||
        typeof data.attendeeName !== "string"
      ) {
        throw new Error("The check-in response was incomplete. Please try again.");
      }

      const alreadyCheckedIn = data.status === "already_checked_in";
      const checkedInAt =
        typeof data.checkedInAt === "string"
          ? new Date(data.checkedInAt)
          : null;

      showScanOutcome({
        tone: alreadyCheckedIn ? "warning" : "success",
        title: alreadyCheckedIn ? "Ticket already checked in" : "Check-in complete",
        detail: [
          data.attendeeName,
          data.ticketName,
          alreadyCheckedIn && checkedInAt && !Number.isNaN(checkedInAt.valueOf())
            ? `Checked in at ${new Intl.DateTimeFormat("en-NG", {
                hour: "numeric",
                minute: "2-digit",
                timeZone: "Africa/Lagos",
              }).format(checkedInAt)}.`
            : null,
        ]
          .filter(Boolean)
          .join(" · "),
      });
      if (!alreadyCheckedIn) {
        router.refresh();
      }
    } catch (error) {
      showScanOutcome({
        tone: "error",
        title: "Ticket not checked in",
        detail:
          error instanceof Error
            ? error.message
            : "We could not verify this ticket. Check your connection and try again.",
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  async function startCamera() {
    const video = videoRef.current;
    if (
      !video ||
      !dialogRef.current?.open ||
      cameraStatus === "starting" ||
      isSubmitting ||
      startingCameraRef.current
    ) {
      return;
    }

    setFeedback(null);
    startingCameraRef.current = true;
    setCameraStatus("starting");
    let decodedTicket = false;

    try {
      const reader = new BrowserQRCodeReader();
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: "environment" } } },
        video,
        (result, _error, scanControls) => {
          if (!result || submittingRef.current) {
            return;
          }

          decodedTicket = true;
          scanControls.stop();
          controlsRef.current = null;
          setCameraStatus("idle");
          const value = result.getText();
          setManualCode(value);
          void checkInTicket(value);
        },
      );

      if (!dialogRef.current?.open || decodedTicket) {
        controls.stop();
        return;
      }
      controlsRef.current = controls;
      setCameraStatus("active");
    } catch {
      if (dialogRef.current?.open) {
        const cameraError = {
          tone: "error" as const,
          title: "Camera unavailable",
          detail:
            "Allow camera access, use a secure connection, or enter the ticket code manually.",
        };
        setFeedback(cameraError);
        showToast(`${cameraError.title}. ${cameraError.detail}`);
      }
      setCameraStatus("idle");
    } finally {
      startingCameraRef.current = false;
    }
  }

  function openScanner() {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) {
      return;
    }

    clearToastTimer();
    setToast(null);
    dialog.showModal();
    void startCamera();
  }

  function closeScanner() {
    stopCamera();
    clearFeedbackTimer();
    clearToastTimer();
    setFeedback(null);
    setToast(null);
    if (dialogRef.current?.open) {
      dialogRef.current.close();
    }
  }

  return (
    <>
      <button
        aria-haspopup="dialog"
        className="button-primary ticket-scanner-trigger"
        onClick={openScanner}
        type="button"
      >
        <QrIcon />
        Scan QR
      </button>

      <dialog
        aria-labelledby="ticket-scanner-heading"
        className="ticket-scanner-dialog"
        onCancel={(event) => {
          event.preventDefault();
          closeScanner();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            closeScanner();
          }
        }}
        onClose={() => {
          stopCamera();
          clearFeedbackTimer();
          clearToastTimer();
        }}
        ref={dialogRef}
      >
        {toast && (
          <div className="ticket-scanner-toast" role="alert">
            <span aria-hidden="true">!</span>
            <p>{toast}</p>
          </div>
        )}

        <section className="ticket-scanner-sheet">
          <header className="ticket-scanner-heading">
            <div>
              <p className="section-kicker">Online check-in</p>
              <h2 id="ticket-scanner-heading">Scan attendee tickets</h2>
            </div>
            <div className="ticket-scanner-header-actions">
              <span className="ticket-scanner-network">Internet required</span>
              <button
                aria-label="Close QR scanner"
                className="ticket-scanner-close"
                onClick={closeScanner}
                type="button"
              >
                <CloseIcon />
              </button>
            </div>
          </header>

          <p className="ticket-scanner-description">
            Scan the QR code from the attendee’s email. If the camera is
            unavailable, paste the full ticket code below.
          </p>

          <div className="ticket-scanner-camera">
            <video
              aria-label="Ticket QR scanner camera"
              autoPlay
              muted
              playsInline
              ref={videoRef}
            />
            {isSubmitting ? (
              <div className="ticket-scanner-camera-empty">
                <strong>Checking ticket…</strong>
              </div>
            ) : feedback ? (
              <div
                aria-live="assertive"
                className={`ticket-scan-feedback is-${feedback.tone}`}
                role={feedback.tone === "error" ? "alert" : "status"}
              >
                <span aria-hidden="true" className="ticket-scan-feedback-mark">
                  {feedback.tone === "success" ? "✓" : "×"}
                </span>
                <strong>{feedback.title}</strong>
                <span>{feedback.detail}</span>
                <button
                  className="button-secondary"
                  onClick={resumeScanning}
                  type="button"
                >
                  {feedback.tone === "success" ? "Again" : "Retry"}
                </button>
              </div>
            ) : cameraStatus !== "active" ? (
              <div className="ticket-scanner-camera-empty">
                <span aria-hidden="true">⌗</span>
                <strong>
                  {cameraStatus === "starting"
                    ? "Starting camera…"
                    : "Camera is off"}
                </strong>
                {cameraStatus === "idle" && (
                  <button
                    className="button-secondary"
                    onClick={() => void startCamera()}
                    type="button"
                  >
                    Start camera
                  </button>
                )}
              </div>
            ) : null}
            <span aria-hidden="true" className="ticket-scanner-frame" />
          </div>

          {lastScan && (
            <div
              aria-live="polite"
              className={`ticket-scan-last-result is-${lastScan.tone}`}
              role="status"
            >
              <span aria-hidden="true">
                {lastScan.tone === "success"
                  ? "✓"
                  : lastScan.tone === "warning"
                    ? "!"
                    : "×"}
              </span>
              <p>
                <strong>
                  Last scan:{" "}
                  {lastScan.tone === "success"
                    ? "Passed"
                    : lastScan.tone === "warning"
                      ? "Already used"
                      : "Failed"}
                </strong>
                <span>{lastScan.detail}</span>
              </p>
            </div>
          )}

          <div className="ticket-scanner-camera-actions">
            {cameraStatus === "active" && (
              <button
                className="button-secondary"
                onClick={stopCamera}
                type="button"
              >
                Stop camera
              </button>
            )}
          </div>

          <form
            className="ticket-scanner-manual"
            onSubmit={(event) => {
              event.preventDefault();
              void checkInTicket(manualCode);
            }}
          >
            <label htmlFor="ticket-manual-code">Or enter ticket code</label>
            <div className="ticket-scanner-manual-row">
              <input
                autoComplete="off"
                id="ticket-manual-code"
                maxLength={512}
                onChange={(event) => setManualCode(event.target.value)}
                placeholder="Paste the full QR code"
                spellCheck={false}
                value={manualCode}
              />
              <button
                className="button-secondary"
                disabled={isSubmitting || !manualCode.trim()}
                type="submit"
              >
                {isSubmitting ? "Checking…" : "Check in"}
              </button>
            </div>
          </form>
        </section>
      </dialog>
    </>
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function QrIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <path d="M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h2v2h-2zM16 12h1v5h-5v-1" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <path d="m5 5 10 10M15 5 5 15" />
    </svg>
  );
}
