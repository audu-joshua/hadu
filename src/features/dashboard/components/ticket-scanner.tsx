"use client";

import { BrowserQRCodeReader } from "@zxing/browser";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type ScanFeedback = {
  tone: "success" | "warning" | "error";
  title: string;
  detail: string;
};

export function TicketScanner({ eventId }: { eventId: string }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const submittingRef = useRef(false);
  const [cameraStatus, setCameraStatus] = useState<
    "idle" | "starting" | "active"
  >("idle");
  const [manualCode, setManualCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);

  useEffect(
    () => () => {
      controlsRef.current?.stop();
    },
    [],
  );

  async function checkInTicket(qrToken: string) {
    const token = qrToken.trim();
    if (!token || submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    controlsRef.current?.stop();
    controlsRef.current = null;
    setCameraStatus("idle");
    setIsSubmitting(true);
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

      setFeedback({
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
      setFeedback({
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
    if (!video || cameraStatus === "starting" || isSubmitting) {
      return;
    }

    setFeedback(null);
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
      controlsRef.current = controls;

      if (decodedTicket) {
        controls.stop();
        controlsRef.current = null;
      } else {
        setCameraStatus("active");
      }
    } catch {
      controlsRef.current?.stop();
      controlsRef.current = null;
      setCameraStatus("idle");
      setFeedback({
        tone: "error",
        title: "Camera unavailable",
        detail:
          "Allow camera access, use a secure connection, or enter the ticket code manually.",
      });
    }
  }

  function stopCamera() {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setCameraStatus("idle");
  }

  return (
    <section aria-labelledby="ticket-scanner-heading" className="ticket-scanner">
      <div className="ticket-scanner-heading">
        <div>
          <p className="section-kicker">Online check-in</p>
          <h2 id="ticket-scanner-heading">Scan a ticket</h2>
        </div>
        <span className="ticket-scanner-network">Internet required</span>
      </div>
      <p className="ticket-scanner-description">
        Scan the QR code from the attendee’s email. If the camera is unavailable,
        paste the full ticket code below.
      </p>

      <div className="ticket-scanner-camera">
        <video
          aria-label="Ticket QR scanner camera"
          autoPlay
          muted
          playsInline
          ref={videoRef}
        />
        {cameraStatus === "idle" && (
          <div className="ticket-scanner-camera-empty">
            <span aria-hidden="true">⌗</span>
            <strong>Camera is off</strong>
            <p>Start the camera when you are ready to scan.</p>
          </div>
        )}
        {cameraStatus === "starting" && (
          <div className="ticket-scanner-camera-empty">
            <strong>Starting camera…</strong>
          </div>
        )}
        <span aria-hidden="true" className="ticket-scanner-frame" />
      </div>

      <div className="ticket-scanner-camera-actions">
        {cameraStatus === "active" ? (
          <button
            className="button-secondary"
            onClick={stopCamera}
            type="button"
          >
            Stop camera
          </button>
        ) : (
          <button
            className="button-primary"
            disabled={cameraStatus === "starting" || isSubmitting}
            onClick={() => void startCamera()}
            type="button"
          >
            {cameraStatus === "starting" ? "Starting…" : "Start camera"}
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

      {feedback && (
        <div
          aria-live="polite"
          className={`ticket-scan-feedback is-${feedback.tone}`}
          role={feedback.tone === "error" ? "alert" : "status"}
        >
          <strong>{feedback.title}</strong>
          <span>{feedback.detail}</span>
        </div>
      )}
    </section>
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
