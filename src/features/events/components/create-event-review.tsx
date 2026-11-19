"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AppLoader } from "@/components/app-loader";
import { ButtonSpinner } from "@/components/button-spinner";
import { authClient } from "@/lib/auth/client";
import {
  formatEventDate,
  formatEventTime,
  formatNaira,
  getYolaDateKey,
} from "@/features/events/date-utils";
import {
  EVENT_DRAFT_STORAGE_PREFIX,
  getCreateEventDraftContactEmail,
  isCreateEventTicketDraft,
  type CreateEventDraft,
} from "@/features/events/create-event-draft";
import { normalizeNigerianPhoneNumber } from "@/features/events/contact-validation";
import {
  deleteEventPosterDraft,
  getEventPosterDraft,
} from "@/features/events/event-poster-drafts";
import { EventPoster } from "./event-poster";
import { EventCreatorChrome } from "./event-creator-chrome";
import { NigerianPhoneInput } from "./nigerian-phone-input";

type SavedEvent = NonNullable<CreateEventDraft["savedEvent"]>;

type CreateEventReviewProps = {
  draftId: string;
  onClose?: () => void;
};

const SERVER_DRAFT_SNAPSHOT = "\u0000server";
const STORAGE_READ_ERROR = "\u0000error";

export function CreateEventReview({
  draftId,
  onClose,
}: CreateEventReviewProps) {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const storedDraft = useSyncExternalStore(
    subscribeToDraftStorage,
    () => readDraftSnapshot(draftId),
    () => SERVER_DRAFT_SNAPSHOT,
  );
  const [draftOverride, setDraftOverride] = useState<{
    draftId: string;
    draft: CreateEventDraft;
  } | null>(null);
  const [posterPreview, setPosterPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const posterPreviewRef = useRef<string | null>(null);

  const snapshot = parseDraftSnapshot(storedDraft, draftId);
  const draft =
    draftOverride?.draftId === draftId ? draftOverride.draft : snapshot.draft;
  const shouldLoadPoster = Boolean(
    draft && !draft.savedEvent?.posterImageUrl,
  );

  useEffect(() => {
    if (!shouldLoadPoster) {
      return;
    }

    let cancelled = false;
    void getEventPosterDraft(draftId)
      .then((file) => {
        if (cancelled || !file) {
          return;
        }

        const previewUrl = URL.createObjectURL(file);
        posterPreviewRef.current = previewUrl;
        setPosterPreview(previewUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMessage(
            "The event details are available, but we could not load the image saved in this browser.",
          );
        }
      });

    return () => {
      cancelled = true;
      if (posterPreviewRef.current) {
        URL.revokeObjectURL(posterPreviewRef.current);
        posterPreviewRef.current = null;
      }
    };
  }, [draftId, shouldLoadPoster]);

  async function saveEventToAccount(currentDraft: CreateEventDraft) {
    const contactEmail = getCreateEventDraftContactEmail(
      currentDraft,
    );
    const contactPhone = normalizeNigerianPhoneNumber(
      currentDraft.contactPhone,
    );
    if (!contactEmail) {
      throw new Error("Add a valid contact email before submitting your event.");
    }
    if (!contactPhone) {
      throw new Error(
        "Add a valid 10-digit Nigerian contact phone before submitting your event.",
      );
    }

    const normalizedDraft: CreateEventDraft = {
      ...currentDraft,
      contactEmail,
      contactPhone,
    };
    const requestBody = new FormData();
    requestBody.append("event", JSON.stringify(normalizedDraft));
    const posterFile = await getEventPosterDraft(draftId);
    if (posterFile) {
      requestBody.append("poster", posterFile, posterFile.name);
    }

    const response = await fetch(
      normalizedDraft.savedEvent
        ? `/api/v1/organizer/events/${encodeURIComponent(normalizedDraft.savedEvent.id)}`
        : "/api/v1/events",
      {
        method: normalizedDraft.savedEvent ? "PATCH" : "POST",
        body: requestBody,
      },
    );
    const result: unknown = await response.json();
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result));
    }

    const savedEvent = getSavedEvent(result);
    if (!savedEvent) {
      throw new Error("The event was not saved correctly. Please try again.");
    }

    const updatedDraft: CreateEventDraft = {
      ...normalizedDraft,
      savedEvent,
    };
    setDraftOverride({ draftId, draft: updatedDraft });
    try {
      window.localStorage.setItem(
        `${EVENT_DRAFT_STORAGE_PREFIX}${draftId}`,
        JSON.stringify(updatedDraft),
      );
    } catch {
      setErrorMessage(
        "Your event was saved to your account, but this browser could not update its local preview.",
      );
    }

    if (posterFile) {
      try {
        await deleteEventPosterDraft(draftId);
      } catch {
        setErrorMessage(
          "Your event was saved, but its local image copy could not be removed from this browser.",
        );
      }
    }

    return updatedDraft;
  }

  function updateContact(
    field: "contactEmail" | "contactPhone",
    value: string,
  ) {
    if (!draft || draft.submittedForReview) {
      return;
    }

    const updatedDraft: CreateEventDraft = { ...draft, [field]: value };
    setDraftOverride({ draftId, draft: updatedDraft });
    try {
      window.localStorage.setItem(
        `${EVENT_DRAFT_STORAGE_PREFIX}${draftId}`,
        JSON.stringify(updatedDraft),
      );
    } catch {
      setErrorMessage(
        "We could not save your contact details in this browser. Check your browser storage settings and try again.",
      );
    }
  }

  async function submitForReview() {
    if (!draft || saving || draft.submittedForReview) {
      return;
    }

    const draftToSubmit: CreateEventDraft = {
      ...draft,
      contactEmail: draft.contactEmail || session?.user?.email || "",
    };
    const contactEmail = getCreateEventDraftContactEmail(draftToSubmit);
    if (!contactEmail) {
      setErrorMessage("Add a valid contact email before submitting your event.");
      document.getElementById("preview-contact-email")?.focus();
      return;
    }
    if (!normalizeNigerianPhoneNumber(draftToSubmit.contactPhone)) {
      setErrorMessage(
        "Add a valid 10-digit Nigerian contact phone before submitting your event.",
      );
      document.getElementById("preview-contact-phone")?.focus();
      return;
    }

    setSaving(true);
    setErrorMessage(null);

    try {
      const savedDraft = await saveEventToAccount({
        ...draftToSubmit,
        contactEmail,
      });
      if (!savedDraft.savedEvent) {
        throw new Error("The event was not saved correctly. Please try again.");
      }

      const response = await fetch(
        `/api/v1/organizer/events/${encodeURIComponent(savedDraft.savedEvent.id)}/submit`,
        { method: "POST" },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getApiErrorMessage(result));
      }

      const submittedDraft: CreateEventDraft = {
        ...savedDraft,
        submittedForReview: true,
      };
      setDraftOverride({ draftId, draft: submittedDraft });
      try {
        window.localStorage.setItem(
          `${EVENT_DRAFT_STORAGE_PREFIX}${draftId}`,
          JSON.stringify(submittedDraft),
        );
      } catch {
        setErrorMessage(
          "Your event was submitted for review, but this browser could not update the local preview.",
        );
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "We could not submit your event for review. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (storedDraft === SERVER_DRAFT_SNAPSHOT || sessionPending) {
    return (
      <main aria-busy="true" className="event-creator-shell">
        <AppLoader
          className="app-loader--fill"
          label="Loading your event preview"
        />
      </main>
    );
  }

  if (!draft) {
    return (
      <div className="event-creator">
        <EventCreatorChrome
          backHref="/create-event"
          backLabel="Back to event details"
          closeHref="/"
          mobileBackHref="/create-event"
          step={4}
        />
        <section className="create-event-message">
          <p className="section-kicker">Event preview</p>
          <h1>Your draft isn’t here</h1>
          <p role="alert">{errorMessage ?? snapshot.error}</p>
          <Link className="button-primary" href="/create-event">
            Start a new event
          </Link>
        </section>
      </div>
    );
  }

  const startsAt = toYolaDateTime(draft.startDate, draft.startTime);
  const endsAt = toYolaDateTime(draft.endDate, draft.endTime);
  const eventPoster = {
    title: draft.title,
    posterTheme: "sunset" as const,
    posterEyebrow: draft.category,
    posterTitle: [draft.title],
    posterImageUrl: draft.savedEvent?.posterImageUrl ?? posterPreview,
  };
  const returnTo = `/create-event/review/${draftId}`;
  const editHref = draft.savedEvent
    ? `/dashboard/events/${encodeURIComponent(draft.savedEvent.id)}/edit`
    : `/create-event?draft=${encodeURIComponent(draftId)}`;
  const editHrefForStep = (step: 2 | 3) =>
    `${editHref}${editHref.includes("?") ? "&" : "?"}step=${step}`;
  const contactEmail = draft.contactEmail || session?.user?.email || "";

  return (
    <div className="event-creator">
      <EventCreatorChrome
        backHref={onClose ? undefined : editHref}
        backLabel="Edit event details"
        closeHref={onClose ? undefined : "/"}
        mobileBackHref={editHref}
        onClose={onClose}
        statusLabel={draft.savedEvent ? "Draft saved" : "Private preview"}
        step={4}
      />
      <div className="event-creator-preview-content">
        <div className="event-creator-step">
          <p className="section-kicker">
            {draft.submittedForReview
              ? "Submitted for review"
              : draft.savedEvent
                ? "Draft saved"
                : "Your private preview"}
          </p>
          <h1>
            {draft.submittedForReview
              ? "Your event is in review."
              : draft.savedEvent
                ? "Your event is saved."
                : "Take a look."}
          </h1>
          <p className="event-creator-description">
            {draft.submittedForReview
              ? "Your event has been submitted directly to the review queue. It will stay private until approved."
              : draft.savedEvent
                ? "This event is saved to your account as a private draft. It is not listed publicly."
                : "Review your event details before submitting them for approval."}
          </p>
        </div>
        <div className="create-event-review-layout">
          <section
            className="create-event-preview"
            aria-label="Event details preview"
          >
            <EventPoster
              className="detail-poster"
              event={eventPoster}
              badge="Draft preview"
            />
            <div className="detail-content">
              <p className="event-card-meta">
                <span>{draft.category}</span>
                <span>{draft.savedEvent ? "Private draft" : "Not published"}</span>
              </p>
              <h2>{draft.title}</h2>
              <p className="detail-summary">{draft.aboutEvent}</p>
              <div className="create-event-preview-rows">
                <div className="create-event-preview-row">
                  <div>
                    <span>When</span>
                    <strong>
                      {startsAt
                        ? `${formatEventDate(startsAt)} · ${formatEventTime(startsAt)}`
                        : "Date to be confirmed"}
                      {endsAt
                        ? ` – ${
                            startsAt &&
                            getYolaDateKey(startsAt) !== getYolaDateKey(endsAt)
                              ? `${formatEventDate(endsAt)} · `
                              : ""
                          }${formatEventTime(endsAt)}`
                        : ""}
                    </strong>
                  </div>
                  <Link href={editHrefForStep(2)} replace={Boolean(onClose)}>
                    Edit
                  </Link>
                </div>
                <div className="create-event-preview-row">
                  <div>
                    <span>Where</span>
                    <strong>
                      {draft.venueName}, {draft.venueArea}, Yola
                    </strong>
                  </div>
                  <Link href={editHrefForStep(2)} replace={Boolean(onClose)}>
                    Edit
                  </Link>
                </div>
                <div className="create-event-preview-row">
                  <div>
                    <span>Tickets</span>
                    {draft.ticketTypes?.length ? (
                      draft.ticketTypes.map((ticket) => (
                        <strong key={ticket.name}>
                          {ticket.name} ·{" "}
                          {ticket.priceNgn === 0
                            ? "Free"
                            : formatNaira(ticket.priceNgn)}{" "}
                          · {ticket.quantity} available
                        </strong>
                      ))
                    ) : (
                      <strong>Ticket details to be added</strong>
                    )}
                  </div>
                  <Link href={editHrefForStep(3)} replace={Boolean(onClose)}>
                    Edit
                  </Link>
                </div>
              </div>
              <div className="create-event-contact-card">
                <h3>Contact details</h3>
                <div className="create-event-contact-grid">
                  <label className="create-event-field">
                    <span>Contact email</span>
                    <input
                      autoComplete="email"
                      disabled={draft.submittedForReview}
                      id="preview-contact-email"
                      maxLength={254}
                      onChange={(event) => {
                        setErrorMessage(null);
                        updateContact("contactEmail", event.currentTarget.value);
                      }}
                      placeholder="you@example.com"
                      required
                      type="email"
                      value={contactEmail}
                    />
                  </label>
                  <label className="create-event-field">
                    <span>Contact phone</span>
                    <NigerianPhoneInput
                      disabled={draft.submittedForReview}
                      id="preview-contact-phone"
                      onChange={(value) => {
                        setErrorMessage(null);
                        updateContact("contactPhone", value);
                      }}
                      required
                      value={draft.contactPhone}
                    />
                  </label>
                </div>
              </div>
            </div>
          </section>
          <aside className="create-event-save-panel">
            <p className="section-kicker">What happens next?</p>
            {draft.submittedForReview ? (
              <>
                <h2>Submitted for review</h2>
                <p>
                  We’ll show the review status in your organizer dashboard.
                  Your event will become public only after the required reviews.
                </p>
                <Link className="button-primary" href="/dashboard">
                  Go to your dashboard
                </Link>
              </>
            ) : session?.user ? (
              <>
                <h2>Ready to submit?</h2>
                <p>
                  {draft.savedEvent
                    ? "This event is saved privately to your organizer account. Submit it for review when you’re ready."
                    : "We’ll save this event to your organizer account and send it for review. It won’t be public until approved."}
                </p>
                <div className="create-event-review-actions is-submit-actions">
                  <button
                    className="button-primary"
                    disabled={saving}
                    onClick={submitForReview}
                    type="button"
                  >
                    {saving ? (
                      <ButtonSpinner label="Submitting event for review" />
                    ) : (
                      "Submit for review"
                    )}
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2>Ready to submit?</h2>
                <p>
                  Create an account or sign in to submit your event for review.
                  It will stay private until approved.
                </p>
                <div className="create-event-review-actions is-submit-actions">
                  <Link
                    className="button-primary"
                    href={`/auth/sign-up?returnTo=${encodeURIComponent(returnTo)}`}
                  >
                    New here? Create account to submit
                  </Link>
                </div>
                <p className="create-event-auth-switch">
                  Have an account?{" "}
                  <Link
                    href={`/auth/sign-in?returnTo=${encodeURIComponent(returnTo)}`}
                  >
                    Sign in
                  </Link>
                </p>
              </>
            )}
            {errorMessage && (
              <p className="auth-error" role="alert">
                {errorMessage}
              </p>
            )}
            <p className="create-event-private-note">
              Creating a preview does not publish your event. Public listings
              require organiser and event review.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}

function isCreateEventDraft(value: unknown): value is CreateEventDraft {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const draft = value as Record<string, unknown>;
  return (
    typeof draft.draftId === "string" &&
    typeof draft.title === "string" &&
    typeof draft.aboutEvent === "string" &&
    typeof draft.category === "string" &&
    typeof draft.contactEmail === "string" &&
    typeof draft.contactPhone === "string" &&
    typeof draft.startDate === "string" &&
    typeof draft.startTime === "string" &&
    typeof draft.endDate === "string" &&
    typeof draft.endTime === "string" &&
    typeof draft.venueName === "string" &&
    typeof draft.venueArea === "string" &&
    (!("submittedForReview" in draft) ||
      typeof draft.submittedForReview === "boolean") &&
    (!("ticketTypes" in draft) ||
      (Array.isArray(draft.ticketTypes) &&
        draft.ticketTypes.every(isCreateEventTicketDraft))) &&
    (!("savedEvent" in draft) || isSavedEvent(draft.savedEvent))
  );
}

function isSavedEvent(value: unknown): value is SavedEvent {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  return (
    "id" in value &&
    typeof value.id === "string" &&
    "slug" in value &&
    typeof value.slug === "string" &&
    "status" in value &&
    (value.status === "draft" || value.status === "changes_requested") &&
    "posterImageUrl" in value &&
    (typeof value.posterImageUrl === "string" || value.posterImageUrl === null)
  );
}

function subscribeToDraftStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function readDraftSnapshot(draftId: string) {
  try {
    return window.localStorage.getItem(
      `${EVENT_DRAFT_STORAGE_PREFIX}${draftId}`,
    );
  } catch {
    return STORAGE_READ_ERROR;
  }
}

function parseDraftSnapshot(
  snapshot: string | null,
  draftId: string,
): { draft: CreateEventDraft | null; error: string | null } {
  if (snapshot === STORAGE_READ_ERROR) {
    return {
      draft: null,
      error:
        "We could not load this draft from your browser. Check your browser storage settings and try again.",
    };
  }

  if (snapshot === null) {
    return {
      draft: null,
      error:
        "This draft is not available in this browser. Start a new event preview to continue.",
    };
  }

  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!isCreateEventDraft(parsed) || parsed.draftId !== draftId) {
      return {
        draft: null,
        error: "This draft could not be read. Start a new event preview to continue.",
      };
    }

    return { draft: parsed, error: null };
  } catch {
    return {
      draft: null,
      error: "This draft could not be read. Start a new event preview to continue.",
    };
  }
}

function getSavedEvent(value: unknown): SavedEvent | null {
  if (typeof value !== "object" || value === null || !("data" in value)) {
    return null;
  }

  const data = value.data;
  if (
    typeof data !== "object" ||
    data === null ||
    !("id" in data) ||
    typeof data.id !== "string" ||
    !("slug" in data) ||
    typeof data.slug !== "string" ||
    !("status" in data) ||
    (data.status !== "draft" && data.status !== "changes_requested") ||
    !("posterImageUrl" in data) ||
    (typeof data.posterImageUrl !== "string" && data.posterImageUrl !== null)
  ) {
    return null;
  }

  return {
    id: data.id,
    slug: data.slug,
    status: data.status,
    posterImageUrl: data.posterImageUrl,
  };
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

  return "We could not submit your event for review. Please try again.";
}

function toYolaDateTime(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return null;
  }

  const value = new Date(`${date}T${time}:00+01:00`);
  return Number.isNaN(value.getTime()) ? null : value.toISOString();
}
